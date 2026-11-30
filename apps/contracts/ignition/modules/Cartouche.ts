import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

/**
 * Deploys CartoucheRegistry and PayRequests. Deploy before opening a window limited to these
 * contracts: a window with allowed targets refuses contract creation.
 */
export default buildModule("CartoucheModule", (m) => {
  const registry = m.contract("CartoucheRegistry");
  const payRequests = m.contract("PayRequests");
  return { registry, payRequests };
});
