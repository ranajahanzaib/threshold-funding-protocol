#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
case "${1:-}" in 11155111|84532) CHAIN_ID="$1";; *) echo "Choose Sepolia (11155111) or Base Sepolia (84532)." >&2; exit 1;; esac
: "${ASSURANCE_RPC_URL:?Set ASSURANCE_RPC_URL}"
: "${DEPLOYER_PRIVATE_KEY:?Set DEPLOYER_PRIVATE_KEY}"
export DEPLOYER_PRIVATE_KEY
ACTUAL="$(cast chain-id --rpc-url "$ASSURANCE_RPC_URL")"
[[ "$ACTUAL" == "$CHAIN_ID" ]] || { echo "RPC chain mismatch" >&2; exit 1; }
forge script contracts/script/DeployTestnet.s.sol:DeployTestnet --rpc-url "$ASSURANCE_RPC_URL" --broadcast
node scripts/deployment-artifact.mjs "$CHAIN_ID"
