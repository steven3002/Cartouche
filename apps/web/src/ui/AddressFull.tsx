import { evmAddress, nativeAddress } from "bowline";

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
 * Shows an address in full, never shortened, in both of its forms. Characters listed in `marks`
 * (indexes into the 40 hex characters) are highlighted, for the look-alike warning.
 */
export function AddressFull({ address, marks }: { address: string; marks?: ReadonlySet<number> }) {
  const hex = evmAddress(address);
  const chars = hex.slice(2).split("");
  return (
    <span style={{ display: "inline-block", fontFamily: "ui-monospace, Menlo, Consolas, monospace", lineHeight: 1.5 }}>
      <span aria-label={hex}>
        0x{" "}
        {chars.map((c, i) => (
          <span key={i}>
            <span style={marks?.has(i) ? { background: "#fda29b", fontWeight: 700 } : undefined}>{c}</span>
            {i % 4 === 3 && i < 39 ? " " : ""}
          </span>
        ))}
      </span>
      <br />
      <span style={{ color: "#475467" }}>{groupBech32(nativeAddress(hex))}</span>
    </span>
  );
}
