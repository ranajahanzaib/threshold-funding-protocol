#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
RPC_PORT="$(node scripts/free-port.mjs 28547)"
WEB_PORT="$(node scripts/free-port.mjs 4307)"
printf '{"rpcUrl":"http://127.0.0.1:%s"}\n' "$RPC_PORT" > packages/chain-config/src/local-network.json
anvil --host 127.0.0.1 --port "$RPC_PORT" > "${TMPDIR:-/tmp}/assurance-test-anvil.log" 2>&1 &
CHAIN_PID=$!
WEB_PID=''
trap '[[ -z "$WEB_PID" ]] || kill "$WEB_PID" 2>/dev/null || true; kill "$CHAIN_PID" 2>/dev/null || true' EXIT
for i in {1..50}; do
  if curl -fsS "http://127.0.0.1:$RPC_PORT" -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}' >/dev/null 2>&1; then break; fi
  sleep .2
done
node scripts/local-demo.mjs
pnpm build
pnpm --filter @assurance/web start --hostname 127.0.0.1 --port "$WEB_PORT" > "${TMPDIR:-/tmp}/assurance-test-web.log" 2>&1 &
WEB_PID=$!
for i in {1..100}; do
  if curl -fsS "http://127.0.0.1:$WEB_PORT" >/dev/null 2>&1; then break; fi
  sleep .2
done
PLAYWRIGHT_BASE_URL="http://127.0.0.1:$WEB_PORT" pnpm --filter @assurance/web e2e
