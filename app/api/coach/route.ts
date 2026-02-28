import { NextResponse } from "next/server";
import { z } from "zod";
import { GoogleGenerativeAI } from "@google/generative-ai";
import type { HistoryMessage, SessionState, Step } from "@/lib/tcrei/types";
import { gateStep, nextStep } from "@/lib/tcrei/gating";
import { buildSystemPrompt } from "@/lib/tcrei/systemPrompt";
import { safeJsonParse } from "@/lib/tcrei/parse";

const StepSchema = z.enum(["task", "context", "reference", "evaluate", "iterate"]);

const DraftSchema = z.object({
  task: z.string().optional(),
  context: z.string().optional(),
  reference: z.string().optional(),
});

const EvaluationSchema = z.object({
  issues: z.array(z.string()).default([]),
  missing: z.array(z.string()).default([]),
  strengths: z.array(z.string()).default([]),
});

const FinalSchema = z.object({
  finalPrompt: z.string(),
  whyItWorks: z.string(),
  reuseTips: z.string(),
});

const SessionSchema: z.ZodType<SessionState> = z.object({
  step: StepSchema,
  draft: DraftSchema,
  evaluation: EvaluationSchema.optional(),
  final: FinalSchema.optional(),
});

const RequestSchema = z.object({
  message: z.string().min(1),
  session: SessionSchema,
  history: z
    .array(
      z.object({
        role: z.enum(["coach", "user"]),
        content: z.string(),
      }),
    )
    .default([]),
  action: z
    .object({
      type: z.enum(["finalize"]).optional(),
    })
    .optional(),
});

const LlmResponseSchema = z.object({
  coachMessage: z.string(),
  step: StepSchema.optional(),
  draft: DraftSchema.optional(),
  evaluation: EvaluationSchema.optional(),
  final: FinalSchema.optional(),
});

type LlmResponse = z.infer<typeof LlmResponseSchema>;

function clampStep(requested: Step, returned?: Step): Step {
  if (!returned) return requested;
  if (returned === requested) return requested;
  return requested;
}

function mergeDraft(prev: SessionState["draft"], next?: SessionState["draft"]) {
  const clean = (s?: string) => (s ?? "").trim();
  return {
    task: clean(next?.task) ? next?.task : prev.task,
    context: clean(next?.context) ? next?.context : prev.context,
    reference: clean(next?.reference) ? next?.reference : prev.reference,
  };
}

function buildFallbackFinal(draft: SessionState["draft"]) {
  const task = (draft.task ?? "").trim();
  const context = (draft.context ?? "").trim();
  const reference = (draft.reference ?? "").trim();

  const finalPrompt = [
    "You are an AI assistant.",
    "",
    "## Task",
    task || "(not provided)",
    "",
    "## Context",
    context || "(not provided)",
    "",
    "## Reference",
    reference || "(not provided)",
    "",
    "## Output",
    "Produce the requested result. Follow the tone/style/constraints from Reference.",
  ].join("\n");

  const whyItWorks = [
    "- The Task is explicit about what to do and what to produce.",
    "- The Context clarifies who it’s for and what success looks like.",
    "- The Reference anchors tone, format, and constraints so the output matches your intent.",
    "- The structure reduces guessing, so results are more consistent and reusable.",
  ].join("\n");

  const reuseTips = [
    "Next time, build your prompt in order:",
    "T: one clear sentence for what you want.",
    "C: who it’s for + why/when you’ll use it.",
    "R: a short example, tone/style, format, and constraints.",
    "E: check what’s vague or missing.",
    "I: tweak only what the evaluation surfaced.",
  ].join("\n");

  return { finalPrompt, whyItWorks, reuseTips };
}

function buildUserPrompt(opts: {
  step: Step;
  message: string;
  draft: SessionState["draft"];
  evaluation?: SessionState["evaluation"];
  forceFinalize: boolean;
}) {
  const { step, message, draft, evaluation, forceFinalize } = opts;
  const draftText = [
    `Task: ${draft.task ?? ""}`.trim(),
    `Context: ${draft.context ?? ""}`.trim(),
    `Reference: ${draft.reference ?? ""}`.trim(),
  ]
    .filter(Boolean)
    .join("\n");

  const evalText = evaluation
    ? JSON.stringify(evaluation, null, 2)
    : "";

  return [
    `Step: ${step}`,
    "",
    "Current draft (may be incomplete):",
    draftText || "(empty)",
    "",
    evaluation ? "Most recent evaluation JSON:" : "",
    evaluation ? evalText : "",
    "",
    `User message: ${message}`,
    "",
    `User finalization requested: ${forceFinalize ? "yes" : "no"}`,
    "",
    "Return ONLY the JSON object per the schema.",
  ]
    .filter((l) => l !== "")
    .join("\n");
}

async function callGemini(opts: {
  step: Step;
  history: HistoryMessage[];
  message: string;
  draft: SessionState["draft"];
  evaluation?: SessionState["evaluation"];
  forceFinalize: boolean;
}): Promise<LlmResponse> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      coachMessage:
        "I can’t access the Coach brain yet (missing `GEMINI_API_KEY`).\n\nFor now, tell me your Task in one sentence: what should the AI do, and what should it produce?",
      step: opts.step,
      draft: {},
      evaluation: undefined,
      final: undefined,
    };
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: "gemini-1.5-flash",
    systemInstruction: buildSystemPrompt(opts.step),
  });

  const recent = opts.history.slice(-12).map((m) => ({
    role: m.role === "user" ? ("user" as const) : ("model" as const),
    parts: [{ text: m.content }],
  }));

  const prompt = buildUserPrompt({
    step: opts.step,
    message: opts.message,
    draft: opts.draft,
    evaluation: opts.evaluation,
    forceFinalize: opts.forceFinalize,
  });

  const result = await model.generateContent({
    contents: [...recent, { role: "user", parts: [{ text: prompt }] }],
  });

  const text = result.response.text();
  const parsed = safeJsonParse(text);
  if (!parsed.ok) {
    return {
      coachMessage:
        "You’re on the right track. Let’s slow this down.\n\nTell me one sentence for the current step, and I’ll help you sharpen it.",
      step: opts.step,
      draft: {},
      evaluation: undefined,
      final: undefined,
    };
  }

  const validated = LlmResponseSchema.safeParse(parsed.value);
  if (!validated.success) {
    return {
      coachMessage:
        "You’re on the right track. Let’s slow this down.\n\nAnswer this with one concrete sentence for the current step, and we’ll tighten it together.",
      step: opts.step,
      draft: {},
      evaluation: undefined,
      final: undefined,
    };
  }

  return validated.data;
}

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = RequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { coachMessage: "Tell me what’s in your head.", session: { step: "task", draft: {} } },
      { status: 400 },
    );
  }

  const { message, session, history, action } = parsed.data;
  const forceFinalize = action?.type === "finalize";

  const effectiveStep: Step =
    session.step === "evaluate" && session.evaluation ? "iterate" : session.step;

  const llm = await callGemini({
    step: effectiveStep,
    history,
    message,
    draft: session.draft,
    evaluation: session.evaluation,
    forceFinalize,
  });

  const usedStep = clampStep(effectiveStep, llm.step);
  const draft = mergeDraft(session.draft, llm.draft);
  const evaluation = llm.evaluation ?? session.evaluation;
  let final = llm.final ?? session.final;

  if (
    usedStep === "iterate" &&
    forceFinalize &&
    !final &&
    draft.task &&
    draft.context &&
    draft.reference
  ) {
    final = buildFallbackFinal(draft);
  }

  const gate = gateStep(usedStep, draft);
  let next: Step = session.step;

  if (usedStep === "iterate") {
    next = "iterate";
  } else if (gate.ok) {
    next = nextStep(usedStep);
  } else {
    next = usedStep;
  }

  let coachMessage = llm.coachMessage;
  let nextSession: SessionState = {
    step: next,
    draft,
    evaluation,
    final,
  };

  if (usedStep === "reference" && gate.ok) {
    const evalLlm = await callGemini({
      step: "evaluate",
      history: [...history, { role: "user", content: message }],
      message: "(auto) Evaluate the current draft.",
      draft,
      evaluation,
      forceFinalize: false,
    });

    coachMessage = evalLlm.coachMessage;
    nextSession = {
      step: "evaluate",
      draft,
      evaluation: evalLlm.evaluation ?? evaluation,
      final,
    };
  }

  return NextResponse.json({
    coachMessage,
    session: nextSession,
    canAdvance: gate.ok,
    advanceReason: gate.reason,
  });
}

