import { isPaid, type Payment } from "./paidStatus.js";

export type PaidState = "checking" | "paid" | "unpaid" | "unknown";

/** The pure rule behind the state: a found payment is "paid" whatever else is unknown; otherwise only a complete search says "unpaid". */
export function paidState(input: { request?: { amountUqor: bigint }; payments: readonly Payment[]; complete?: boolean; failed: boolean }): PaidState {
  if (input.request && isPaid(input.payments, input.request.amountUqor)) return "paid";
  if (input.failed) return "unknown";
  if (input.complete === undefined) return "checking";
  return input.complete ? "unpaid" : "unknown";
}
