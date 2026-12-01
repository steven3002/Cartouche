import { NotFoundPanel, LoadError } from "../../ui/StatePanel.js";
import { Refusal, REFUSALS } from "../../ui/refusals.js";

/** Long or odd ids are shown shortened, so the heading never breaks the page. */
function shown(raw: string): string {
  return raw.length > 32 ? `${raw.slice(0, 32)}…` : raw;
}

/** `/pay/abc`: the link itself is wrong, so nothing was read from the chain. */
export function MalformedPayLink({ raw }: { raw: string }) {
  return (
    <NotFoundPanel title="That isn't a pay link.">
      <p className="[overflow-wrap:anywhere]">
        Pay links end in a request number, like /pay/12, and “{shown(raw)}” isn't one. Check the link with the person who sent it.
      </p>
    </NotFoundPanel>
  );
}

/**
 * Reading a pay request failed: "does not exist" only when the contract answered that there is no
 * such request; when the testnet did not answer, it says so and offers Try again instead.
 */
export function PayRequestError({ raw, error, onRetry }: { raw: string; error: unknown; onRetry?: () => unknown }) {
  if (error instanceof Refusal && error.message === REFUSALS.requestMissing)
    return (
      <NotFoundPanel title={REFUSALS.requestMissing}>
        <p className="[overflow-wrap:anywhere]">
          There is no pay request #{shown(raw)} on QoreChain testnet. The link may have been copied wrongly: check it with the person who sent it.
        </p>
      </NotFoundPanel>
    );
  return <LoadError error={error} what={`pay request #${shown(raw)}`} onRetry={onRetry} />;
}
