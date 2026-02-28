"use client";

import { useMemo, useRef, useState } from "react";
import { FinalOutput, type FinalOutputData } from "./FinalOutput";
import { StepIndicator } from "./StepIndicator";
import type { HistoryMessage, SessionState } from "@/lib/tcrei/types";

type Role = "coach" | "user";

type ChatMessage = {
  id: string;
  role: Role;
  content: string;
};

const OPENING_MESSAGE =
  "You don’t need to be clear yet. We’ll figure it out together.\nTell me what’s in your head.";

function uid() {
  return Math.random().toString(16).slice(2) + Date.now().toString(16);
}

export function Chat() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: uid(), role: "coach", content: OPENING_MESSAGE },
  ]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [session, setSession] = useState<SessionState>({
    step: "task",
    draft: {},
  });
  const [lastAdvanceReason, setLastAdvanceReason] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const coachHint = useMemo(() => {
    switch (session.step) {
      case "task":
        return "Task: what should the AI do (and what should it produce)?";
      case "context":
        return "Context: who is this for, and why now?";
      case "reference":
        return "Reference: examples, tone/style, constraints, or a model to imitate.";
      case "evaluate":
        return "Evaluate: what’s unclear or missing in the draft?";
      case "iterate":
        return "Iterate: refine based on what we learned.";
    }
  }, [session.step]);

  function scrollToBottom() {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }

  async function send(text: string, action?: { type: "finalize" }) {
    const userMessage: ChatMessage = { id: uid(), role: "user", content: text };
    setMessages((m) => [...m, userMessage]);
    setInput("");
    setIsSending(true);
    queueMicrotask(scrollToBottom);

    try {
      const history: HistoryMessage[] = [...messages, userMessage].map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          message: text,
          session,
          history,
          action,
        }),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = (await res.json()) as {
        coachMessage: string;
        session: SessionState & { final?: FinalOutputData };
        canAdvance?: boolean;
        advanceReason?: string;
      };

      setMessages((m) => [...m, { id: uid(), role: "coach", content: data.coachMessage }]);
      setSession(data.session);
      setLastAdvanceReason(data.advanceReason ?? null);
      queueMicrotask(scrollToBottom);
    } catch {
      setMessages((m) => [
        ...m,
        {
          id: uid(),
          role: "coach",
          content:
            "I hit a technical snag talking to the coach backend.\n\nFor now, tell me your Task in one sentence: what should the AI do, and what should it produce?",
        },
      ]);
      setLastAdvanceReason(null);
      queueMicrotask(scrollToBottom);
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-zinc-500">
              An AI coach that teaches you how to prompt properly
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
              TCREI Prompt Coach
            </h1>
          </div>
          <StepIndicator step={session.step} />
        </div>
        <div className="text-sm text-zinc-600">{coachHint}</div>
        {lastAdvanceReason ? (
          <div className="text-xs text-zinc-500">{lastAdvanceReason}</div>
        ) : null}
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.6fr_1fr]">
        <section className="flex min-h-[520px] flex-col rounded-2xl border border-zinc-200 bg-white shadow-sm">
          <div
            ref={scrollRef}
            className="flex-1 space-y-3 overflow-auto p-4"
            aria-label="Chat transcript"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={[
                  "flex",
                  m.role === "user" ? "justify-end" : "justify-start",
                ].join(" ")}
              >
                <div
                  className={[
                    "max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6",
                    m.role === "user"
                      ? "bg-zinc-900 text-white"
                      : "bg-zinc-50 text-zinc-900",
                  ].join(" ")}
                >
                  <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide opacity-70">
                    {m.role === "user" ? "You" : "Coach"}
                  </div>
                  <div className="whitespace-pre-wrap">{m.content}</div>
                </div>
              </div>
            ))}
          </div>

          <form
            className="flex gap-2 border-t border-zinc-200 p-3"
            onSubmit={(e) => {
              e.preventDefault();
              const text = input.trim();
              if (!text || isSending) return;
              void send(text);
            }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type what you’re thinking…"
              className="flex-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/20"
              disabled={isSending}
              aria-label="Message input"
            />
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </section>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
            <h2 className="text-base font-semibold text-zinc-900">Working Draft</h2>
            <div className="mt-3 space-y-3 text-sm">
              <div>
                <div className="font-semibold text-zinc-700">Task</div>
                <div className="mt-1 whitespace-pre-wrap text-zinc-600">
                  {session.draft.task || "—"}
                </div>
              </div>
              <div>
                <div className="font-semibold text-zinc-700">Context</div>
                <div className="mt-1 whitespace-pre-wrap text-zinc-600">
                  {session.draft.context || "—"}
                </div>
              </div>
              <div>
                <div className="font-semibold text-zinc-700">Reference</div>
                <div className="mt-1 whitespace-pre-wrap text-zinc-600">
                  {session.draft.reference || "—"}
                </div>
              </div>
            </div>
            {session.step === "iterate" && !session.final ? (
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void send("Finalize it.", { type: "finalize" })}
                  disabled={
                    isSending ||
                    !session.draft.task ||
                    !session.draft.context ||
                    !session.draft.reference
                  }
                  className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  Finalize
                </button>
                <div className="text-xs text-zinc-500">
                  This will produce the copyable final prompt + explanations.
                </div>
              </div>
            ) : null}
          </section>

          {session.final ? <FinalOutput data={session.final} /> : null}
        </aside>
      </div>
    </div>
  );
}

