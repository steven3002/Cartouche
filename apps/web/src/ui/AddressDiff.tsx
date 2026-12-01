import { Check } from "lucide-react";

import { diffGroups, sharedEnds } from "../features/lookalike/match.js";

function Chars({ text, differing, strong }: { text: string; differing: number[]; strong: boolean }) {
  return (
    <>
      {text.split("").map((ch, j) =>
        differing.includes(j) && strong ? (
          <span key={j} className="rounded-[3px] bg-diff font-bold underline decoration-danger decoration-2 underline-offset-[3px]">
            {ch}
          </span>
        ) : (
          <span key={j}>{ch}</span>
        ),
      )}
    </>
  );
}

const spell = (s: string) => s.split("").join(" ");

/**
 * The look-alike comparison: both addresses aligned group over group, every differing character
 * marked by the app with a fill, bold and an underline, and the copied ends labelled. With `onTap`,
 * each differing group is a button the payer must press to compare it.
 */
export function AddressDiff({
  known,
  candidate,
  knownLabel,
  candidateLabel,
  tapped,
  onTap,
}: {
  known: string;
  candidate: string;
  knownLabel: string;
  candidateLabel: string;
  tapped?: ReadonlySet<number>;
  onTap?: (group: number) => void;
}) {
  const groups = diffGroups(known, candidate);
  const differing = groups.filter((g) => g.differing.length > 0);
  const chars = groups.reduce((n, g) => n + g.differing.length, 0);
  const ends = sharedEnds(known, candidate);
  return (
    <div>
      {!onTap && (
        <p className="sr-only">
          {knownLabel}: {known}. {candidateLabel}: {candidate}.
        </p>
      )}
      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px] font-semibold text-ink">
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full border-2 border-ink" aria-hidden="true" />
          Top line: {knownLabel}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-danger" aria-hidden="true" />
          Bottom line: {candidateLabel}
        </span>
      </div>
      <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
        {groups.map((g) => {
          const differs = g.differing.length > 0;
          const isTapped = tapped?.has(g.index) ?? false;
          const content = (
            <>
              <span className="block text-ink">
                <Chars text={g.known} differing={g.differing} strong={false} />
              </span>
              <span className="block">
                <Chars text={g.candidate} differing={g.differing} strong />
              </span>
              <span className="mt-0.5 flex h-4 items-center justify-center text-[10px] font-bold uppercase tracking-wide">
                {differs ? (
                  isTapped ? (
                    <Check aria-hidden="true" className="h-3.5 w-3.5 text-ink anim-fade" strokeWidth={3} />
                  ) : (
                    <span className="text-danger">{onTap ? "tap" : "differs"}</span>
                  )
                ) : g.index === 0 || g.index === 9 ? (
                  <span className="text-muted">copied</span>
                ) : (
                  <span className="text-muted">same</span>
                )}
              </span>
            </>
          );
          const cell = `mono flex min-h-[52px] flex-col items-center justify-center rounded-xl border px-1 py-1.5 text-center text-[15px] leading-5`;
          if (differs && onTap)
            return (
              <button
                key={g.index}
                type="button"
                aria-pressed={isTapped}
                aria-label={`Group ${g.index + 1}: ${knownLabel} ${spell(g.known)}; ${candidateLabel} ${spell(g.candidate)}; different`}
                onClick={() => onTap(g.index)}
                className={`${cell} ${isTapped ? "border-ink bg-card" : "border-danger bg-danger-tint/60 hover:bg-danger-tint"}`}
              >
                {content}
              </button>
            );
          return (
            <div key={g.index} className={`${cell} ${differs ? "border-danger/70 bg-danger-tint/40" : "border-line bg-card"}`} aria-hidden="true">
              {content}
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-ink">
        <strong className="font-bold">
          {differing.length} of 10 groups differ ({chars} of 40 characters).
        </strong>{" "}
        {ends.first + ends.last > 0 && `The first ${ends.first} and last ${ends.last} characters match: that is all most wallets show.`}
      </p>
    </div>
  );
}
