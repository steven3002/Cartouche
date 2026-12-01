import { Check } from "lucide-react";

/** The claim flow's steps, with real progress only: done, current, or still to come. */
export function StepTracker({ steps, current }: { steps: readonly string[]; current: number }) {
  return (
    <div>
      <p className="text-sm font-semibold text-ink sm:hidden">
        Step {Math.min(current + 1, steps.length)} of {steps.length} · {steps[Math.min(current, steps.length - 1)]}
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-tint sm:hidden" aria-hidden="true">
        <div className="h-full rounded-full bg-gradient-to-r from-lime-2 to-lime-deep" style={{ width: `${(Math.min(current, steps.length) / steps.length) * 100}%` }} />
      </div>
      <ol className="hidden items-center gap-2 sm:flex" aria-label="Steps">
        {steps.map((s, i) => {
          const state = i < current ? "done" : i === current ? "current" : "todo";
          return (
            <li key={s} className="flex flex-1 items-center gap-2" aria-current={state === "current" ? "step" : undefined}>
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold ${
                  state === "done" ? "border-ink bg-ink text-white" : state === "current" ? "border-ink bg-lime text-ink shadow-glow" : "border-line-strong bg-card text-muted"
                }`}
              >
                {state === "done" ? <Check aria-hidden="true" className="h-4 w-4" strokeWidth={3} /> : i + 1}
              </span>
              <span className={`text-sm font-semibold ${state === "todo" ? "text-muted" : "text-ink"}`}>
                {s}
                <span className="sr-only">{state === "done" ? " (done)" : state === "current" ? " (current step)" : ""}</span>
              </span>
              {i < steps.length - 1 && <span className={`h-0.5 flex-1 rounded-full ${i < current ? "bg-ink" : "bg-line"}`} aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
