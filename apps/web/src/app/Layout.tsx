import { detectQorex, nativeAddress } from "bowline";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAccount } from "wagmi";

import { cartoucheRegistryAddress, payRequestsAddress } from "../chain/generated/contracts.js";
import { EVM_CHAIN_ID, explorerAddressUrl } from "../chain/rest.js";
import { LogoMark } from "../ui/Logo.js";
import { Notice } from "../ui/Notice.js";
import { OfflineBanner } from "../ui/OfflineBanner.js";
import { CrashPanel } from "../ui/StatePanel.js";
import { shellNotice } from "../ui/shellNotice.js";
import { TestnetChip } from "../ui/TestnetChip.js";
import { ErrorBoundary } from "./ErrorBoundary.js";
import { WalletButton } from "./WalletButton.js";

export const SOURCE_URL = "https://github.com/steven3002/Cartouche";

const NAV = [
  { to: "/check", label: "Check" },
  { to: "/claim", label: "Claim" },
  { to: "/request", label: "Request" },
];

const navClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-10 items-center rounded-full px-4 text-[14px] font-semibold transition-colors ${
    isActive ? "bg-lime text-ink" : "text-ink/80 hover:bg-ink/5 hover:text-ink"
  }`;

const footLink = "text-white underline-offset-4 hover:underline";

export function Layout() {
  const { isConnected, chainId } = useAccount();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const qorex = detectQorex();
  const deployed = Boolean(cartoucheRegistryAddress && payRequestsAddress);
  const notice = shellNotice({ path: pathname, qorexPresent: qorex.present, connected: isConnected, wrongChain: chainId !== EVM_CHAIN_ID, deployed });

  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only-focusable fixed left-3 top-3 z-50 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 px-3 pt-3 sm:px-4">
        <div className="mx-auto max-w-wide rounded-full border border-ink/10 bg-white/85 shadow-soft backdrop-blur-xl">
          <div className="flex h-16 items-center gap-2 pl-3 pr-2 sm:pl-5">
            <Link to="/" className="mr-1 inline-flex min-h-11 items-center gap-2.5 rounded-full pr-2 text-ink">
              <LogoMark size={30} />
              <span className="text-[19px] font-bold tracking-[-0.03em]">Cartouche</span>
            </Link>
            <TestnetChip />
            <nav aria-label="Main" className="mx-auto hidden items-center gap-1 rounded-full bg-sage p-1 md:flex">
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} className={navClass}>
                  {n.label}
                </NavLink>
              ))}
            </nav>
            <div className="ml-auto hidden md:block">
              <WalletButton />
            </div>
            <button
              type="button"
              className="ml-auto inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink/5 text-ink hover:bg-ink/10 md:hidden"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={() => setMenuOpen((o) => !o)}
            >
              {menuOpen ? <X aria-hidden="true" className="h-5 w-5" /> : <Menu aria-hidden="true" className="h-5 w-5" />}
              <span className="sr-only">{menuOpen ? "Close the menu" : "Open the menu"}</span>
            </button>
          </div>
        </div>
        {menuOpen && (
          <div id="mobile-menu" className="mx-auto mt-2 max-w-wide rounded-card border border-ink/10 bg-white/95 p-3 shadow-card backdrop-blur-xl md:hidden">
            <nav aria-label="Main menu" className="flex flex-col gap-1">
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} className={({ isActive }) => `${navClass({ isActive })} min-h-12 text-base`}>
                  {n.label}
                </NavLink>
              ))}
            </nav>
            <div className="mt-3 border-t border-line pt-3">
              <WalletButton className="w-full justify-center" />
            </div>
          </div>
        )}
      </header>

      <OfflineBanner />
      {notice && (
        <div className="mx-auto w-full max-w-app px-4 pt-3 sm:px-6">
          <Notice kind={notice.kind}>{notice.text}</Notice>
        </div>
      )}

      <main id="main" className="flex-1">
        {/* A crash while drawing a page keeps the header and footer; moving to another page clears it. */}
        <ErrorBoundary
          resetKey={pathname}
          fallback={
            <section className={`mx-auto w-full max-w-app px-4 pb-16 pt-8 sm:px-6`}>
              <CrashPanel />
            </section>
          }
        >
          <Outlet />
        </ErrorBoundary>
      </main>

      <footer className="on-dark mx-3 mb-3 mt-16 rounded-panel bg-ink px-6 py-10 text-white sm:mx-4 sm:px-10">
        <div className="mx-auto grid max-w-wide gap-8 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2.5 text-lime">
              <LogoMark size={30} />
              <span className="text-[19px] font-bold tracking-[-0.03em] text-white">Cartouche</span>
            </div>
            <p className="mt-4 max-w-md text-sm leading-6 text-muted-dark">
              <strong className="font-semibold text-white">QoreChain testnet only</strong> (qorechain-diana, EVM chain 9800). Testnet QOR has no value.
              Claims and pay requests are signed with ML-DSA-87 and checked on chain.
            </p>
            <p className="mt-3 max-w-md text-sm leading-6 text-muted-dark">
              Everything here is read from the chain or checked live, except what is marked{" "}
              <span className="whitespace-nowrap rounded-full border border-dashed border-white/60 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
                Demo
              </span>
              : that is sample data, and nothing is sent.
            </p>
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-lime">On chain</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {cartoucheRegistryAddress && (
                <li>
                  <a className={footLink} href={explorerAddressUrl(nativeAddress(cartoucheRegistryAddress))} target="_blank" rel="noreferrer">
                    CartoucheRegistry ↗
                  </a>
                </li>
              )}
              {payRequestsAddress && (
                <li>
                  <a className={footLink} href={explorerAddressUrl(nativeAddress(payRequestsAddress))} target="_blank" rel="noreferrer">
                    PayRequests ↗
                  </a>
                </li>
              )}
              <li className="text-muted-dark">The explorer opens on mainnet: switch it to Testnet.</li>
            </ul>
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-lime">Project</h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <a className={footLink} href={SOURCE_URL} target="_blank" rel="noreferrer">
                  Source code ↗
                </a>
              </li>
              <li>
                <a className={footLink} href={`${SOURCE_URL}#design-and-credits`} target="_blank" rel="noreferrer">
                  Design and credits ↗
                </a>
              </li>
              <li className="text-muted-dark">MIT licence</li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
