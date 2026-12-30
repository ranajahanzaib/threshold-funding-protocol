#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
PORT="$(node scripts/free-port.mjs 38547)"
RPC="http://127.0.0.1:$PORT"
KEY="$(node -e "const r=require('module').createRequire(process.cwd()+'/apps/web/package.json');process.stdout.write(r('viem/accounts').generatePrivateKey())")"
ADDRESS="$(KEY="$KEY" node -e "const r=require('module').createRequire(process.cwd()+'/apps/web/package.json');process.stdout.write(r('viem/accounts').privateKeyToAccount(process.env.KEY).address)")"
PID=''
trap '[[ -z "$PID" ]] || kill "$PID" 2>/dev/null || true' EXIT
for CHAIN in 11155111 84532 31337; do
  anvil --host 127.0.0.1 --port "$PORT" --chain-id "$CHAIN" --silent >/dev/null 2>&1 &
  PID=$!
  for i in {1..50}; do
    if [[ "$(cast chain-id --rpc-url "$RPC" 2>/dev/null || true)" == "$CHAIN" ]]; then break; fi
    sleep .2
  done
  [[ "$(cast chain-id --rpc-url "$RPC")" == "$CHAIN" ]]
  cast rpc --rpc-url "$RPC" anvil_setBalance "$ADDRESS" 0x56BC75E2D63100000 >/dev/null
  if [[ "$CHAIN" == 31337 ]]; then
    if DEPLOYER_PRIVATE_KEY="$KEY" forge script contracts/script/DeployTestnet.s.sol:DeployTestnet --rpc-url "$RPC" >/dev/null 2>&1; then
      echo "Unsupported chain unexpectedly accepted" >&2; exit 1
    fi
  else
    DEPLOYER_PRIVATE_KEY="$KEY" forge script contracts/script/DeployTestnet.s.sol:DeployTestnet --rpc-url "$RPC" >/dev/null
  fi
  kill "$PID"
  wait "$PID" 2>/dev/null || true
  PID=''
done
echo "Testnet deployment simulations and unsupported-chain guard passed."
