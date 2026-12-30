# Assurance

**Fund what matters. Together.**

Assurance is an open-source, testnet-only public-goods funding protocol. Each pool holds contributions until its fixed target is reached. If the deadline passes first, contributors can claim individual refunds.

![Assurance overview showing local funding metrics, outcomes and public-good pools](docs/screenshots/overview.png)

**Unaudited. Never deploy to mainnet or use real funds.** Passing tests and static analysis do not replace an independent security audit.

## Product views

The screenshots show the application running against a local Anvil chain with fictional projects and real test transactions.

| View                                                 | What it shows                                       |
| ---------------------------------------------------- | --------------------------------------------------- |
| [Explore pools](docs/screenshots/explore-pools.png)  | Search, filters and funding progress                |
| [Pool details](docs/screenshots/pool-details.png)    | Proposal, immutable terms and contribution activity |
| [Protocol analytics](docs/screenshots/analytics.png) | Funding outcomes and category breakdowns            |
| [Create pool](docs/screenshots/create-pool.png)      | Funding terms in the creation wizard                |

## Local development

Install Node.js 22, pnpm 12.31.0 and Foundry 1.11.0. Then run

```sh
pnpm install --frozen-lockfile
bash scripts/dev-local.sh
```

The script starts a fresh loopback-only Anvil, deploys the factory and test token, seeds eight fictional projects through real transactions, and starts the web app. It selects free ports if 3000 or 28547 is occupied. The terminal prints the web address. Stop it with Ctrl+C.

The generated local deployment and RPC configuration are written to `deployments/local/31337.json`, `apps/web/lib/deployments.json` and `packages/chain-config/src/local-network.json`. They describe the current ephemeral chain. Restart the script to regenerate them after a chain reset. Never use Anvil accounts outside local testing.

Connect an injected wallet to the printed RPC URL with chain ID 31337. WalletConnect is available when `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` is set in `apps/web/.env.local`. Browsing does not require a wallet. mUSDC is freely mintable and has six decimals. It is unrelated to genuine USDC.

## Verification

```sh
forge fmt --check
forge test
FOUNDRY_PROFILE=nightly forge test --match-contract AssuranceInvariant
slither . --compile-force-framework foundry --filter-paths 'contracts/lib|node_modules|contracts/test|contracts/script'
pnpm --filter @assurance/web lint
pnpm typecheck
pnpm --filter @assurance/web test
pnpm build
pnpm --filter @assurance/web exec playwright install chromium
bash scripts/test-browser.sh
```

Run `bash scripts/scan-secrets.sh` with Gitleaks installed to scan the publishable worktree and Git history. CI runs the same scan with Gitleaks 8.30.1.

Browser tests start a disposable local chain and web server. They create pools, send local transactions and advance chain time. Install Slither 0.11.6 in a Python virtual environment.

## Testnet deployment

Only Sepolia (11155111) and Base Sepolia (84532) are accepted by the deployment script. The factory's fixed asset allowlist includes native ETH and a newly deployed, freely mintable test token.

```sh
export ASSURANCE_RPC_URL='https://your-testnet-rpc'
# Supply DEPLOYER_PRIVATE_KEY securely in the environment.
bash scripts/deploy-testnet.sh 11155111
```

The script checks the RPC chain ID before broadcasting. It writes a receipt-backed deployment manifest and updates the web deployment configuration. Verify the source with `bash scripts/verify-testnet.sh 11155111` (or `84532` for Base Sepolia). Supply `ETHERSCAN_API_KEY` securely through the environment. Configure an appropriate RPC endpoint and rebuild the frontend before hosting. Cloudflare Workers configuration is included in `apps/web/wrangler.jsonc` and `open-next.config.ts`. Build and preview with

```sh
pnpm --filter @assurance/web cf:build
pnpm --filter @assurance/web cf:preview
```

Values prefixed with `NEXT_PUBLIC_` are included in the browser bundle. Use only public, appropriately restricted endpoints and project identifiers there. Keep deployment keys and private RPC credentials in the server or CI secret environment.

After configuring a Cloudflare account and testnet deployments, `pnpm --filter @assurance/web cf:deploy` publishes the Worker. Set public RPC and WalletConnect values at build time.

## Test token minting and reviewed assets

The deployed MockUSDC is freely mintable on testnets. Find its address in the receipt-backed deployment manifest, then use

```sh
# AMOUNT is in six-decimal base units, e.g. 1000000 for 1 mUSDC.
cast send "$MOCK_USDC" 'mint(address,uint256)' "$RECIPIENT" "$AMOUNT" --rpc-url "$ASSURANCE_RPC_URL" --interactive
```

Use only testnet accounts and test funds. The token is unrelated to genuine USDC.

To support additional reviewed standard tokens, deploy a factory with their addresses in its constructor allowlist and record each token in the corresponding web deployment's `assets` array with `address`, `symbol` and `decimals`. Confirm decimals against the token contract and independently review its transfer semantics first. The interface excludes assets absent from this registry. Changing the registry cannot modify an existing factory's allowlist.

## Architecture

- `contracts/src` contains isolated immutable pools, the permissionless factory, types and test token.
- `contracts/test` covers lifecycle, isolation, fuzzing, reentry and stateful accounting.
- `packages/protocol-sdk` contains blockchain reads and event discovery.
- `packages/contract-abis`, `packages/chain-config` and `packages/shared` contain typed ABIs, network definitions and shared domain types.
- `apps/web` contains the responsive Next.js application and wallet transaction flows.
- `scripts` contains local seeding and testnet deployment tools.
- `docs/protocol.md` and `THREAT_MODEL.md` describe the accounting and trust assumptions.
- `docs/stack.md` records stack and compatibility decisions.
- `docs/assets.md` describes the demo imagery and its license.
- `SECURITY.md` describes the audit status and reporting guidance.

## Dependencies

Solidity 0.8.39, OpenZeppelin 5.6.1, viem 2.58.14, Foundry 1.11.0, forge-std 1.18.0 and Slither 0.11.6 are pinned. The forge-std source is vendored with its licenses. The frontend's exact resolved versions are recorded in its manifest and lockfile.

## Limitations

Funding assurance does not guarantee project delivery. Metadata is creator-supplied and unverified. The local index reads RPC logs on demand and is intended for small testnet deployments. Large deployments need a rebuildable indexer and provider-specific range limits. A beneficiary that cannot receive ETH can leave a funded pool permanently locked. Review beneficiary receive behavior before creating a pool. No administrator can recover or redirect funds.

## License & Custom Work

[![Hire me](https://img.shields.io/badge/Open%20to%20work-work%40withrana.com-brightgreen)](mailto:work@withrana.com) [![LinkedIn](https://img.shields.io/badge/LinkedIn-workwithrana-0A66C2?style=flat&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/workwithrana)
[![Upwork](https://img.shields.io/badge/Upwork-Hire%20Me-14A800?style=flat&logo=upwork&logoColor=white)](https://www.upwork.com/freelancers/~01bbcf6edb91a8df5f)
[![Contra](https://img.shields.io/badge/Contra-Hire%20Me-000000?style=flat)](https://contra.com/ranajahanzaib/)

**License:** MIT, see [LICENSE](LICENSE). Free for personal, academic, and commercial use.

**Author:** Rana Jahanzaib

**Need this built for your stack?** Email me what you’re working on: work@withrana.com
