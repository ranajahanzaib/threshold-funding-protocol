import { factoryAbi, poolAbi } from "@assurance/contract-abis";
import {
  zero,
  type ActivityRecord,
  type Pool,
  type Summary,
} from "@assurance/shared";
import {
  createPublicClient,
  http,
  keccak256,
  parseAbi,
  type Address,
  type Chain,
  type Hash,
} from "viem";
export * from "@assurance/chain-config";
export * from "@assurance/contract-abis";
export * from "@assurance/shared";
export function client(chain: Chain) {
  return createPublicClient({
    chain,
    transport: http(undefined, {
      batch: { batchSize: 100, wait: 10 },
      retryCount: 3,
      timeout: 10000,
    }),
  });
}
async function readMetadata(
  uri: string,
  hash: Hash,
): Promise<Record<string, unknown>> {
  try {
    let bytes: Uint8Array;
    if (uri.startsWith("data:application/json;base64,")) {
      if (uri.length > 350000) return {};
      bytes = Uint8Array.from(atob(uri.slice(uri.indexOf(",") + 1)), (c) =>
        c.charCodeAt(0),
      );
    } else {
      const url = uri.startsWith("ipfs://")
        ? "https://ipfs.io/ipfs/" + uri.slice(7)
        : uri;
      if (!url.startsWith("https://")) return {};
      const response = await fetch(url, {
        signal: AbortSignal.timeout(8000),
        credentials: "omit",
      });
      if (
        !response.ok ||
        Number(response.headers.get("content-length") || 0) > 262144 ||
        !response.body
      )
        return {};
      const reader = response.body.getReader();
      const parts: Uint8Array[] = [];
      let size = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 262144) {
          await reader.cancel();
          return {};
        }
        parts.push(value);
      }
      bytes = new Uint8Array(size);
      let offset = 0;
      for (const part of parts) {
        bytes.set(part, offset);
        offset += part.length;
      }
    }
    if (bytes.length > 262144 || keccak256(bytes) !== hash) return {};
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}
export async function loadPools(
  chain: Chain,
  factory?: Address,
): Promise<Pool[]> {
  if (!factory) return [];
  const rpc = client(chain);
  const blockNumber = await rpc.getBlockNumber();
  const anchor = await rpc.getBlock({ blockNumber });
  const count = await rpc.readContract({
    address: factory,
    abi: factoryAbi,
    functionName: "poolCount",
    blockNumber,
  });
  const addresses: Address[] = [];
  for (let i = 0n; i < count; i += 100n)
    addresses.push(
      ...(await rpc.readContract({
        address: factory,
        abi: factoryAbi,
        functionName: "getPools",
        args: [i, 100n],
        blockNumber,
      })),
    );
  const results: unknown[] = [];
  // Bound aggregate call size; use HTTP-batched reads if the RPC cannot run
  // deployless Multicall3 at the selected block.
  for (let i = 0; i < addresses.length; i += 100) {
    const batch = addresses.slice(i, i + 100);
    const contracts = batch.map((address) => ({
      address,
      abi: poolAbi,
      functionName: "getPoolSummary" as const,
    }));
    try {
      results.push(
        ...(await rpc.multicall({
          contracts,
          allowFailure: false,
          blockNumber,
          deployless: true,
        })),
      );
    } catch {
      results.push(
        ...(await Promise.all(
          contracts.map((contract) =>
            rpc.readContract({ ...contract, blockNumber }),
          ),
        )),
      );
    }
  }
  if ((await rpc.getBlock({ blockNumber })).hash !== anchor.hash)
    throw new Error("Chain reorganized during pool discovery. Retry the read.");
  return Promise.all(
    results.map(async (r, i) => {
      const s = r as Summary;
      const meta = await readMetadata(s.metadataURI, s.metadataHash);
      return {
        ...s,
        address: addresses[i],
        chainId: chain.id,
        cover:
          typeof meta.cover === "string" && /^https:\/\//.test(meta.cover)
            ? meta.cover
            : undefined,
        location: typeof meta.location === "string" ? meta.location : undefined,
        schedule: typeof meta.schedule === "string" ? meta.schedule : undefined,
        beneficiaryDetails:
          typeof meta.beneficiaryDetails === "string"
            ? meta.beneficiaryDetails
            : undefined,
        fictional: meta.fictional === true,
        budget: typeof meta.budget === "string" ? meta.budget : undefined,
        deliverables:
          typeof meta.deliverables === "string" ? meta.deliverables : undefined,
        milestones:
          typeof meta.milestones === "string" ? meta.milestones : undefined,
        links: typeof meta.links === "string" ? meta.links : undefined,
        name: typeof meta.name === "string" ? meta.name : "Public-good pool",
        proposal: typeof meta.proposal === "string" ? meta.proposal : undefined,
        description:
          typeof meta.description === "string"
            ? meta.description
            : "Metadata is not available in the local index.",
        category:
          typeof meta.category === "string" ? meta.category : "Public goods",
      };
    }),
  );
}
export const short = (a: string) => a.slice(0, 6) + "…" + a.slice(-4);
export function amount(
  n: bigint,
  asset: Address = zero,
  decimals = asset === zero ? 18 : 6,
) {
  const precision = Math.min(4, decimals);
  const divisor = 10n ** BigInt(decimals - precision);
  const rounded = (n + divisor / 2n) / divisor;
  const scale = 10n ** BigInt(precision);
  if (n > 0n && rounded === 0n)
    return "<" + (precision ? "0." + "0".repeat(precision - 1) + "1" : "1");
  const whole = (rounded / scale).toLocaleString("en-US");
  const fraction = (rounded % scale)
    .toString()
    .padStart(precision, "0")
    .replace(/0+$/, "");
  return precision && fraction ? whole + "." + fraction : whole;
}
export const states = ["Funding", "Funded", "Expired", "Released"];

export async function loadActivity(
  chain: Chain,
  pools: Pool[],
  fromBlock = 0n,
  factory?: Address,
): Promise<ActivityRecord[]> {
  if (!pools.length) return [];
  const rpc = client(chain);
  const head = await rpc.getBlockNumber();
  const depth = Math.max(1, Number(process.env.NEXT_PUBLIC_CONFIRMATIONS) || 1);
  const end = head >= BigInt(depth - 1) ? head - BigInt(depth - 1) : 0n;
  const anchor = await rpc.getBlock({ blockNumber: end });
  const events = parseAbi([
    "event Contributed(address indexed contributor,uint256 amount)",
    "event TargetReached(uint256 timestamp)",
    "event FundsReleased(address indexed beneficiary,uint256 amount)",
    "event RefundClaimed(address indexed contributor,uint256 amount)",
  ]);
  const records: ActivityRecord[] = [];
  // Bound each RPC request to accommodate common provider limits.
  for (let start = fromBlock; start <= end; start += 2000n) {
    const stop = start + 1999n > end ? end : start + 1999n;
    if (factory) {
      const created = await rpc.getLogs({
        address: factory,
        event: factoryAbi[4],
        fromBlock: start,
        toBlock: stop,
      });
      for (const log of created)
        if (log.blockNumber && log.transactionHash && log.args.pool)
          records.push({
            pool: log.args.pool,
            kind: "PoolCreated",
            account: log.args.creator,
            block: log.blockNumber,
            hash: log.transactionHash,
            index: log.logIndex,
          });
    }
    const logs = await rpc.getLogs({
      address: pools.map((p) => p.address),
      events,
      fromBlock: start,
      toBlock: stop,
    });
    for (const log of logs) {
      if (!log.blockNumber || !log.transactionHash) continue;
      const args = log.args as {
        contributor?: Address;
        beneficiary?: Address;
        amount?: bigint;
      };
      records.push({
        pool: log.address,
        kind: log.eventName,
        account: args.contributor ?? args.beneficiary,
        amount: args.amount,
        block: log.blockNumber,
        hash: log.transactionHash,
        index: log.logIndex,
      });
    }
  }
  if ((await rpc.getBlock({ blockNumber: end })).hash !== anchor.hash)
    throw new Error("Chain reorganized during event indexing. Retry the read.");
  const blocks = [...new Set(records.map((record) => record.block))];
  const timestamps = new Map<bigint, bigint>();
  for (let i = 0; i < blocks.length; i += 100) {
    const batch = await Promise.all(
      blocks
        .slice(i, i + 100)
        .map((blockNumber) => rpc.getBlock({ blockNumber })),
    );
    for (const block of batch) timestamps.set(block.number, block.timestamp);
  }
  for (const record of records) record.timestamp = timestamps.get(record.block);
  if ((await rpc.getBlock({ blockNumber: end })).hash !== anchor.hash)
    throw new Error("Chain reorganized during event indexing. Retry the read.");
  return records.sort((a, b) =>
    a.block === b.block ? b.index - a.index : Number(b.block - a.block),
  );
}
