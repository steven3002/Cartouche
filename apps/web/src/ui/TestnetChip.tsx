/** Says, at the point of trust, that everything here is on QoreChain testnet. */
export function TestnetChip({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-ink/15 bg-lime px-3 py-1 text-xs font-bold text-ink ${className}`}
      title="QoreChain testnet (qorechain-diana, EVM chain 9800). Testnet QOR has no value."
    >
      <span className="h-1.5 w-1.5 rounded-full bg-ink" aria-hidden="true" />
      Testnet
    </span>
  );
}

/** Marks sample data that was not read from the chain. */
export function DemoChip({ children = "Demo data, not on chain" }: { children?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-dashed border-ink/60 bg-card px-3 py-1 text-xs font-bold uppercase tracking-wide text-ink">
      {children}
    </span>
  );
}
