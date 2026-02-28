import type { Draft, Step } from "./types";

function normalize(s: string) {
  return s.trim().replace(/\s+/g, " ");
}

function wordCount(s: string) {
  const t = normalize(s);
  if (!t) return 0;
  return t.split(" ").length;
}

const TASK_VERBS = [
  "write",
  "draft",
  "create",
  "generate",
  "summarize",
  "explain",
  "teach",
  "plan",
  "outline",
  "design",
  "build",
  "improve",
  "rewrite",
  "edit",
  "analyze",
];

function includesAny(s: string, needles: string[]) {
  const lower = s.toLowerCase();
  return needles.some((n) => lower.includes(n));
}

export type GateResult = { ok: boolean; reason: string };

export function gateTask(task: Draft["task"]): GateResult {
  const t = (task ?? "").trim();
  if (!t) return { ok: false, reason: "Task is empty." };
  if (wordCount(t) < 6) {
    return { ok: false, reason: "Task is too short to be specific." };
  }
  if (!includesAny(t, TASK_VERBS)) {
    return {
      ok: false,
      reason: "Task is missing a clear action verb (e.g., write, summarize, generate).",
    };
  }
  return { ok: true, reason: "Task is specific enough to move on." };
}

export function gateContext(context: Draft["context"]): GateResult {
  const c = (context ?? "").trim();
  if (!c) return { ok: false, reason: "Context is empty." };
  if (wordCount(c) < 6) return { ok: false, reason: "Context is too short to be useful." };

  const hasAudience = includesAny(c, [
    "for ",
    "audience",
    "customer",
    "client",
    "team",
    "students",
    "reader",
    "users",
  ]);
  const hasPurpose = includesAny(c, ["so that", "because", "to ", "goal", "aim", "trying"]);

  if (!hasAudience || !hasPurpose) {
    return {
      ok: false,
      reason: "Context should include who it’s for and why it matters.",
    };
  }

  return { ok: true, reason: "Context is clear enough to move on." };
}

export function gateReference(reference: Draft["reference"]): GateResult {
  const r = (reference ?? "").trim();
  if (!r) return { ok: false, reason: "Reference is empty." };
  if (wordCount(r) < 5) return { ok: false, reason: "Reference is too short to guide style/constraints." };

  const hasSignal = includesAny(r, [
    "tone",
    "style",
    "format",
    "example",
    "constraints",
    "must",
    "avoid",
    "do not",
    "like ",
    "imitate",
    "similar to",
  ]);

  if (!hasSignal) {
    return {
      ok: false,
      reason:
        "Reference should include at least one of: an example, a tone/style, a format, or constraints.",
    };
  }

  return { ok: true, reason: "Reference is clear enough to evaluate." };
}

export function nextStep(step: Step): Step {
  switch (step) {
    case "task":
      return "context";
    case "context":
      return "reference";
    case "reference":
      return "evaluate";
    case "evaluate":
      return "iterate";
    case "iterate":
      return "iterate";
  }
}

export function gateStep(step: Step, draft: Draft): GateResult {
  switch (step) {
    case "task":
      return gateTask(draft.task);
    case "context":
      return gateContext(draft.context);
    case "reference":
      return gateReference(draft.reference);
    case "evaluate":
      return { ok: true, reason: "Ready to iterate." };
    case "iterate":
      return { ok: true, reason: "Iterating." };
  }
}

