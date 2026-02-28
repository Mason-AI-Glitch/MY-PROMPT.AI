import type { Step } from "@/lib/tcrei/types";

const STEPS: Array<{ key: Step; label: string }> = [
  { key: "task", label: "Task" },
  { key: "context", label: "Context" },
  { key: "reference", label: "Reference" },
  { key: "evaluate", label: "Evaluate" },
  { key: "iterate", label: "Iterate" },
];

function stepIndex(step: Step) {
  return Math.max(
    0,
    STEPS.findIndex((s) => s.key === step),
  );
}

export function StepIndicator({ step }: { step: Step }) {
  const currentIdx = stepIndex(step);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {STEPS.map((s, idx) => {
        const isCurrent = idx === currentIdx;
        const isDone = idx < currentIdx;
        return (
          <div key={s.key} className="flex items-center gap-2">
            <div
              className={[
                "rounded-full border px-3 py-1 text-sm",
                isCurrent
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : isDone
                    ? "border-zinc-300 bg-zinc-100 text-zinc-900"
                    : "border-zinc-200 bg-white text-zinc-500",
              ].join(" ")}
              aria-current={isCurrent ? "step" : undefined}
            >
              {s.label}
            </div>
            {idx < STEPS.length - 1 ? (
              <div className="h-px w-6 bg-zinc-200" aria-hidden="true" />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

