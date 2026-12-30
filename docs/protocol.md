# Protocol and accounting

A factory validates the asset allowlist and deploys one independent pool per agreement. Creator, beneficiary, asset, target and deadline are fixed at construction. The metadata URI and content hash cannot be changed. Native ETH is represented by the zero address.

## State transitions

```text
Funding -- exact target before deadline --> Funded -- release --> Released
Funding -- timestamp >= deadline -------> Expired -- individual claims --> Expired
```

Contributions require a timestamp strictly before the deadline and an amount between one unit and the remaining capacity. A funded pool remains funded after its deadline until released. Anyone may trigger release, which always pays the fixed beneficiary. Only the contributor can claim their own refund.

## Accounting

Accepted contributions are recorded per address and in a cumulative total. Refunds zero the contributor's recorded balance before payment. Release records settlement before payment. Both paths use a reentrancy guard and revert atomically if transfer fails.

```text
accepted <= target
outstanding = accepted - refunded - released
balance >= outstanding
```

Direct token transfers and forced ETH are excluded from accepted totals. Surplus cannot trigger funding and has no recovery path. The exact-cap rule eliminates overfunding. Pull refunds avoid iteration over contributors. Separate pools isolate custody and avoid proxy administration.

## Tokens

The factory's deployment-time allowlist must contain only reviewed, standard assets. ERC-20 contributions use SafeERC20 and verify the exact balance increase. Fee-on-transfer, rebasing and other balance-changing tokens are unsupported. An allowlist entry does not establish token safety. The mock token is unrestricted and test-only.

## Events and SDK

The factory emits PoolCreated with the pool, creator, beneficiary, asset, target and deadline. Pools emit Contributed, TargetReached, FundsReleased and RefundClaimed. Read getPoolSummary for current authoritative state. Event history is useful for discovery and reporting. The SDK uses deployless multicall with an HTTP-batched fallback for pool reads. Its loadActivity uses bounded log ranges and confirmation depth. Reads check an anchor block hash and retry on a reorganization. Re-read the chain before acting.

## Metadata

The wizard embeds UTF-8 JSON in a base64 data URI and records its Keccak-256 hash. The client verifies the hash before displaying the contents. Fields include name, description, detailed proposal, category, budget, deliverables, milestones, links, cover, location, schedule and beneficiary details. HTTPS and IPFS metadata is also supported when readable through the browser. The client rejects content with a mismatched hash or over 256 KiB. The creator's claims remain unverified. Large metadata increases deployment gas.

## Transactions

Connect a compatible injected wallet or configure WalletConnect. Select the correct chain. For an ERC-20 contribution, approve the exact amount first, then contribute. Transactions are simulated before wallet submission and receipts are checked. A failed payment leaves accounting unchanged.

## SDK usage

The SDK exports typed ABIs, chain definitions, shared types and read helpers.

```ts
import {
  sepolia,
  loadPools,
  loadActivity,
  client,
  poolAbi,
} from "@assurance/protocol-sdk";

const pools = await loadPools(sepolia, factoryAddress);
const activity = await loadActivity(
  sepolia,
  pools,
  deploymentBlock,
  factoryAddress,
);
const summary = await client(sepolia).readContract({
  address: poolAddress,
  abi: poolAbi,
  functionName: "getPoolSummary",
});
```

Supply a receipt-backed factory address and deployment block for the selected testnet. Read the current summary and the connected account's contribution before acting. The application uses TanStack Query to refresh discovery after transactions and periodically. It reindexes logs from the deployment block and checks the anchor block hash to detect a reorganization during a read. Configure `NEXT_PUBLIC_CONFIRMATIONS` for receipt confirmation depth and the event index's lag behind the chain head. The browser's current cache is ephemeral. Large deployments should use a rebuildable indexer.

## Contribution, release and refund

1. Connect a wallet on the pool's chain. Check the immutable terms and beneficiary.
2. For a token, approve only the intended amount to the individual pool. Then contribute that amount. For ETH, send the exact amount as transaction value.
3. When the target is reached, anyone can call release. The contract transfers only the accounted amount to the immutable beneficiary.
4. If the deadline passes below target, each contributor can call claimRefund. The claim clears that account's balance before the transfer. A failed transfer reverts the entire transaction.

The contract does not guarantee delivery of a project. Verify the beneficiary address before creation. For a contract beneficiary, simulate a representative ETH transfer and review its receive logic before funding. A contract able to repair its own receive logic may resume accepting payment. Otherwise a rejecting beneficiary can permanently lock funds. There is no administrator recovery or beneficiary replacement.

## Deployment and review

See the root README for local startup, testnet deployment, minting, source verification and Cloudflare hosting. The factory constructor accepts only explicitly reviewed token addresses. Review the token's decimals, transfer behavior and issuer controls before adding it to the web asset registry. The registry does not change the on-chain allowlist.

The deploy scripts reject all chain IDs except Sepolia and Base Sepolia. An independent audit of the exact source, compiler settings, deployed bytecode, assets and deployment process is required before any consideration of mainnet use. Static analysis and passing tests do not substitute for that audit.
