# Threat model

## Assets and trust boundaries

Each pool holds ETH or one allowlisted standard ERC-20. Contributors trust chain consensus, the deployed bytecode, the chosen asset's behavior and their selected beneficiary. The frontend and RPC are not authoritative custody components.

## Controls

- Immutable terms and isolated pools prevent administrative redirection and cross-pool accounting.
- Checks, effects, interactions and a reentrancy guard protect settlement.
- Exact caps, balance-delta checks and pull refunds constrain liabilities.
- The factory has a fixed asset allowlist and no owner withdrawal.
- Deployment tooling permits only Sepolia and Base Sepolia.

## Residual risks

A beneficiary may be inactive or reject ETH. Before creation, verify the beneficiary address and test its receive behavior. A beneficiary contract may repair its own receive logic if designed to do so. Otherwise funds can remain locked permanently. No administrator can replace the beneficiary or rescue funds.

Token issuers may pause, blacklist or upgrade tokens. Unsupported token semantics can break settlement. Forced transfers create inaccessible surplus. RPC providers can omit events or fail, and reorganizations can invalidate recent receipts. Metadata can be misleading even when its hash matches. Funding does not establish delivery. Wallet compromise and phishing remain possible.

## Static analysis review

Slither 0.11.6 reported timestamp comparisons, a low-level ETH call and an arbitrary-send-ETH warning. Deadline comparisons are intrinsic to the protocol and depend on chain timestamps. The ETH call checks success and its recipients are the immutable beneficiary or the refund caller. Settlement is guarded and accounting is updated before the call. The findings require review during an independent audit.

## Audit gate

Before any mainnet use, obtain an independent audit of the exact source, compiler settings, deployed bytecode, supported assets and deployment process. Resolve findings, retest and obtain explicit authorization. The included deployment tooling rejects mainnet.
