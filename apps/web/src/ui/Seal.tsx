export type SealKind = "verified" | "attention" | "checking" | "none";

const SIZES = {
  sm: { h: 40, text: "text-[15px]", pad: "px-4", r: 20 },
  md: { h: 48, text: "text-[17px]", pad: "px-5", r: 24 },
  lg: { h: 60, text: "text-[22px] sm:text-[26px]", pad: "px-6", r: 30 },
} as const;

const STROKE: Record<Exclude<SealKind, "none">, string> = {
  verified: "text-verified",
  attention: "text-warning",
  checking: "text-muted",
};

/**
 * The cartouche: an oval with an end bar that encloses a name. It is closed and solid only for a
 * verified name; a claim that needs attention gets a dashed amber oval without the bar, one being
 * checked a dashed grey one, and a claim that is not valid no enclosure at all. The shape is
 * decoration: the verdict is always written next to it.
 */
export function Seal({ label, kind, size = "md", animate = true }: { label: string; kind: SealKind; size?: keyof typeof SIZES; animate?: boolean }) {
  const s = SIZES[size];
  const text = <span className={`mono relative z-10 font-bold ${s.text} [overflow-wrap:anywhere]`}>{label}</span>;
  if (kind === "none") return <span className={`inline-flex min-w-0 items-center ${s.pad} text-ink`}>{text}</span>;
  const dashed = kind !== "verified";
  return (
    <span className={`relative inline-flex min-w-0 max-w-full items-center ${s.pad} ${STROKE[kind]}`} style={{ minHeight: s.h }}>
      <span aria-hidden="true" className={`pointer-events-none absolute inset-[1.5px] ${!dashed && animate ? "anim-seal" : ""}`}>
        <svg className="h-full w-full overflow-visible" fill="none">
          <rect
            width="100%"
            height="100%"
            rx={s.r - 1.5}
            stroke="currentColor"
            strokeWidth={kind === "verified" ? 3 : 2}
            strokeDasharray={dashed ? "6 5" : undefined}
          />
        </svg>
      </span>
      {/* The end bar closes the cartouche: drawn only when the name is verified. */}
      {kind === "verified" && (
        <span aria-hidden="true" className={`absolute -right-3 top-[12%] h-[76%] w-[3px] rounded-full bg-current ${animate ? "anim-bar" : ""}`} />
      )}
      <span className="text-ink">{text}</span>
    </span>
  );
}
