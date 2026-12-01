import { evmAddress, nativeAddress } from "bowline";

import { CopyButton } from "./CopyButton.js";

/** Splits the 40 hex characters of a 0x address into groups of four after the prefix. */
export function groupHex(address: string): string {
  const hex = address.slice(2);
  return `0x ${hex.match(/.{1,4}/g)?.join(" ") ?? hex}`;
}

/** Splits a qor1 address into groups of four after the `qor1` prefix. */
export function groupBech32(address: string): string {
  const body = address.slice(4);
  return `qor1 ${body.match(/.{1,4}/g)?.join(" ") ?? body}`;
}

/**
 * Shows an address in full, never shortened, in both of its forms. Groups of four wrap as whole
 * groups, so a phone never scrolls sideways. Characters listed in `marks` (indexes into the 40 hex
 * characters) are marked with a fill, bold and an underline, for the look-alike warning.
 */
export function AddressFull({
  address,
  marks,
  copy = false,
  native = true,
  className = "",
}: {
  address: string;
  marks?: ReadonlySet<number>;
  copy?: boolean;
  native?: boolean;
  className?: string;
}) {
  const hex = evmAddress(address);
  const chars = hex.slice(2).split("");
  const groups = Array.from({ length: 10 }, (_, g) => chars.slice(g * 4, g * 4 + 4));
  return (
    <span className={`inline-flex max-w-full flex-wrap items-start gap-x-3 gap-y-2 ${className}`}>
      <span className="mono block min-w-0 text-[15px] leading-6 sm:text-base">
        <span aria-label={hex} className="flex flex-wrap gap-x-[0.55em]">
          <span className="text-muted">0x</span>
          {groups.map((group, g) => (
            <span key={g} className="whitespace-nowrap">
              {group.map((c, j) => {
                const i = g * 4 + j;
                return marks?.has(i) ? (
                  <span key={i} className="rounded-[3px] bg-diff font-bold underline decoration-danger decoration-2 underline-offset-[3px]">
                    {c}
                  </span>
                ) : (
                  <span key={i}>{c}</span>
                );
              })}
            </span>
          ))}
        </span>
        {native && <span className="mt-0.5 block text-[13px] leading-5 text-muted [overflow-wrap:anywhere]">{groupBech32(nativeAddress(hex))}</span>}
      </span>
      {copy && <CopyButton text={hex} label="Copy address" />}
    </span>
  );
}
