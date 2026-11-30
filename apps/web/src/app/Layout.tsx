import { ConnectButton } from "@rainbow-me/rainbowkit";
import { detectQorex } from "bowline";
import { NavLink, Outlet } from "react-router-dom";
import { useAccount } from "wagmi";

import { cartoucheRegistryAddress, payRequestsAddress } from "../chain/generated/contracts.js";
import { EVM_CHAIN_ID } from "../chain/rest.js";
import { Notice } from "../ui/Notice.js";
import { REFUSALS } from "../ui/refusals.js";

const link = ({ isActive }: { isActive: boolean }) => ({
  color: "#101828",
  fontWeight: isActive ? 700 : 400,
  textDecoration: isActive ? "underline" : "none",
});

export function Layout() {
  const { isConnected, chainId } = useAccount();
  const qorex = detectQorex();
  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 860, margin: "0 auto", padding: "1rem", color: "#101828" }}>
      <header style={{ display: "flex", flexWrap: "wrap", gap: "1rem", alignItems: "center", justifyContent: "space-between" }}>
        <NavLink to="/" style={{ fontSize: "1.4rem", fontWeight: 800, color: "#101828", textDecoration: "none" }}>
          Cartouche
        </NavLink>
        <nav style={{ display: "flex", gap: "1rem" }}>
          <NavLink to="/check" style={link}>
            Check
          </NavLink>
          <NavLink to="/claim" style={link}>
            Claim
          </NavLink>
          <NavLink to="/request" style={link}>
            Request payment
          </NavLink>
        </nav>
        <ConnectButton chainStatus="none" showBalance={false} />
      </header>
      {!qorex.present && <Notice kind="info">{REFUSALS.qorexMissing}</Notice>}
      {isConnected && chainId !== EVM_CHAIN_ID && <Notice kind="warn">{REFUSALS.wrongNetwork}</Notice>}
      {(!cartoucheRegistryAddress || !payRequestsAddress) && <Notice kind="warn">{REFUSALS.notDeployed}</Notice>}
      <main>
        <Outlet />
      </main>
      <footer style={{ marginTop: "3rem", fontSize: "0.85rem", color: "#475467" }}>
        QoreChain testnet only (qorechain-diana, EVM chain 9800). Claims and pay requests are signed with ML-DSA-87 and checked on chain.
      </footer>
    </div>
  );
}
