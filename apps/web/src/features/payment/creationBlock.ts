/** What the search for a request's creation block needs from the chain. */
export interface BlockReader {
  latestBlock(): Promise<bigint>;
  blockTimestamp(block: bigint): Promise<bigint>;
  /** The block of this request's `RequestCreated` event within the range, if it is there. */
  requestCreatedBlock(from: bigint, to: bigint): Promise<bigint | undefined>;
}

/** Blocks that can share the creation block's second; the event is looked for this far past the first. */
const SAME_SECOND_SPAN = 50n;

/**
 * The block a request was created in. The contract stores the block's timestamp (`createdAt`) but not
 * its number, and the node answers `eth_getLogs` over at most 10,000 blocks, so this walks back from the
 * latest block until a block is older than `createdAt`, finds the first block at or after it by bisection,
 * and reads the request's creation event just there.
 */
export async function findCreationBlock(reader: BlockReader, createdAt: bigint): Promise<bigint> {
  const latest = await reader.latestBlock();
  let high = latest;
  let step = 1_024n;
  let low = high > step ? high - step : 1n;
  while (low > 1n && (await reader.blockTimestamp(low)) >= createdAt) {
    high = low;
    step *= 2n;
    low = high > step ? high - step : 1n;
  }
  // Now block `low` is older than createdAt (or is block 1) and block `high` is not.
  while (low < high) {
    const mid = (low + high) / 2n;
    if ((await reader.blockTimestamp(mid)) >= createdAt) high = mid;
    else low = mid + 1n;
  }
  // The node refuses a range that ends past its latest block.
  const end = high + SAME_SECOND_SPAN > latest ? latest : high + SAME_SECOND_SPAN;
  const exact = await reader.requestCreatedBlock(high, end);
  return exact ?? high;
}

export interface CreationStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** A request's creation block never changes, so it is looked up once per browser. */
export async function creationBlockOf(
  store: CreationStore,
  contract: string,
  id: bigint,
  find: () => Promise<bigint>,
): Promise<bigint> {
  const key = `cartouche:created-block:${contract.toLowerCase()}:${id}`;
  const saved = store.getItem(key);
  if (saved && /^\d+$/.test(saved)) return BigInt(saved);
  const found = await find();
  store.setItem(key, found.toString());
  return found;
}
