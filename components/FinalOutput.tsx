import type { FinalOutput as FinalOutputData } from "@/lib/tcrei/types";

export type { FinalOutputData };

export function FinalOutput({
  data,
}: {
  data: FinalOutputData;
}) {
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // If clipboard fails (permissions), user can still select/copy manually.
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-base font-semibold text-zinc-900">✅ Final Prompt</h2>
        <button
          type="button"
          onClick={() => copy(data.finalPrompt)}
          className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm text-zinc-900 hover:bg-zinc-50"
        >
          Copy
        </button>
      </div>
      <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-zinc-50 p-3 text-sm text-zinc-900">
        {data.finalPrompt}
      </pre>

      <div className="mt-4 grid gap-3">
        <div className="rounded-xl bg-zinc-50 p-3">
          <div className="text-sm font-semibold text-zinc-900">🧠 Why it works</div>
          <div className="mt-1 whitespace-pre-wrap text-sm text-zinc-700">
            {data.whyItWorks}
          </div>
        </div>
        <div className="rounded-xl bg-zinc-50 p-3">
          <div className="text-sm font-semibold text-zinc-900">
            🔁 How to reuse the framework
          </div>
          <div className="mt-1 whitespace-pre-wrap text-sm text-zinc-700">
            {data.reuseTips}
          </div>
        </div>
      </div>
    </section>
  );
}

