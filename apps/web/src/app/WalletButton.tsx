import { ConnectButton } from "@rainbow-me/rainbowkit";
import { Wallet } from "lucide-react";

/**
 * RainbowKit's own Connect button, drawn through its documented custom renderer so it matches the
 * pill buttons; the library still owns the connect, account and network modals.
 */
export function WalletButton({ className = "" }: { className?: string }) {
  return (
    <ConnectButton.Custom>
      {({ account, chain, mounted, openAccountModal, openChainModal, openConnectModal }) => {
        const pill = `inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors ${className}`;
        if (!mounted)
          return (
            <span aria-hidden="true" className={`${pill} invisible`}>
              Connect QoreX
            </span>
          );
        if (!account || !chain)
          return (
            <button type="button" onClick={openConnectModal} className={`${pill} bg-ink text-white hover:bg-ink-2`}>
              <Wallet aria-hidden="true" className="h-4 w-4" />
              Connect QoreX
            </button>
          );
        if (chain.unsupported)
          return (
            <button type="button" onClick={openChainModal} className={`${pill} bg-warning text-white`}>
              Wrong network
            </button>
          );
        return (
          <button type="button" onClick={openAccountModal} className={`${pill} border border-ink/20 bg-card text-ink hover:border-ink`}>
            <span className="h-2 w-2 rounded-full bg-lime-deep" aria-hidden="true" />
            <span className="mono">{account.displayName}</span>
            <span className="sr-only">: open your account</span>
          </button>
        );
      }}
    </ConnectButton.Custom>
  );
}
