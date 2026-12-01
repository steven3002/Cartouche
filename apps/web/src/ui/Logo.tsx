/** Cartouche's mark: an empty cartouche, the frame that encloses a name once it is verified. */
export function LogoMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size * 0.62} viewBox="0 0 40 25" fill="none" aria-hidden="true" className={className}>
      <rect x="2" y="2" width="30" height="21" rx="10.5" stroke="currentColor" strokeWidth="3" />
      <line x1="37" y1="3.5" x2="37" y2="21.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
