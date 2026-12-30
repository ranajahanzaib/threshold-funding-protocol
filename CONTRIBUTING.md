# Contributing

Contributions to Assurance are welcome. Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Development

Install Node.js 22, pnpm 12.31.0 and Foundry 1.11.0. Install dependencies and start the local application.

```sh
pnpm install --frozen-lockfile
bash scripts/dev-local.sh
```

The local environment uses an isolated Anvil chain and test funds. See the [README](README.md) for configuration and testnet deployment details.

## Checks

Run the relevant checks before opening a pull request.

```sh
forge fmt --check contracts/src contracts/test contracts/script
forge test
node scripts/check-abis.mjs
pnpm --filter @assurance/web lint
pnpm typecheck
pnpm --filter @assurance/web test
pnpm build
```

Browser tests run against a disposable local chain with `bash scripts/test-browser.sh`. They require Chromium and Foundry on the command path. Run `bash scripts/scan-secrets.sh` with Gitleaks installed to check the worktree and Git history.

## Pull requests

Describe the change, its motivation and the checks performed. Include tests for behavior changes and update documentation when interfaces change. Changes to custody or settlement logic should explain their effect on accounting invariants and security assumptions.

Report vulnerabilities privately using the [security policy](SECURITY.md).
