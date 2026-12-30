#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
case "${1:-}" in
  11155111) MANIFEST=deployments/sepolia/11155111.json ;;
  84532) MANIFEST=deployments/base-sepolia/84532.json ;;
  *) echo "Choose Sepolia (11155111) or Base Sepolia (84532)." >&2; exit 1 ;;
esac
: "${ETHERSCAN_API_KEY:?Set the explorer API key}"
FACTORY="$(node -p "require('./$MANIFEST').factory")"
TOKEN="$(node -p "require('./$MANIFEST').mockUSDC")"
ARGS="$(cast abi-encode 'constructor(address[])' "[$TOKEN]")"
forge verify-contract --chain "$1" --compiler-version 0.8.39 --num-of-optimizations 200 "$TOKEN" contracts/src/MockUSDC.sol:MockUSDC --watch
forge verify-contract --chain "$1" --compiler-version 0.8.39 --num-of-optimizations 200 --constructor-args "$ARGS" "$FACTORY" contracts/src/AssurancePoolFactory.sol:AssurancePoolFactory --watch
