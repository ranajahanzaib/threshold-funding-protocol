#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
command -v anvil >/dev/null || { echo "Install Foundry 1.11.0 and put anvil on PATH." >&2; exit 1; }
RPC_PORT="$(node scripts/free-port.mjs "${ASSURANCE_RPC_PORT:-28547}")"
WEB_PORT="$(node scripts/free-port.mjs "${PORT:-3000}")"
printf '{"rpcUrl":"http://127.0.0.1:%s"}\n' "$RPC_PORT" > packages/chain-config/src/local-network.json
anvil --host 127.0.0.1 --port "$RPC_PORT" > "${TMPDIR:-/tmp}/assurance-anvil.log" 2>&1 &
ANVIL_PID=$!
trap 'kill "$ANVIL_PID" 2>/dev/null || true' EXIT
for i in {1..50}; do
  if curl -fsS "http://127.0.0.1:$RPC_PORT" -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}' >/dev/null 2>&1; then break; fi
  kill -0 "$ANVIL_PID" 2>/dev/null || { echo "Anvil failed to start" >&2; exit 1; }
  sleep .2
done
node scripts/local-demo.mjs
echo "Assurance is available at http://127.0.0.1:$WEB_PORT"
pnpm dev --hostname 127.0.0.1 --port "$WEB_PORT"
