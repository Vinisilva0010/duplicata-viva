#!/usr/bin/env bash
# Demo do zero: compila, publica contratos novos, sobe a interface e roda o
# exemplo de R$ 100.000 com os três ataques. Precisa de Node 22, pnpm e Docker.
#
#   pnpm demo              rede LOCAL (fork da testnet; sem saldo, sem conta)
#   pnpm demo --testnet    Robinhood testnet (precisa de ETH de teste na chave)
#   --exit                 encerra ao terminar (senão a interface fica no ar)
set -euo pipefail
cd "$(dirname "$0")/.."
MODE=local; STAY=1
for a in "$@"; do case "$a" in --testnet) MODE=testnet ;; --exit) STAY=0 ;; esac; done

IMG=ghcr.io/foundry-rs/foundry@sha256:043752653d5be351c71709091b3db97c4421c907eb40ea294195e7f532aadf46
RH=https://rpc.testnet.chain.robinhood.com
HOME_DV="$HOME/.duplicata-viva"; mkdir -p "$HOME_DV" .data; chmod 700 "$HOME_DV"
PIDS=()
cleanup() {
  for p in "${PIDS[@]:-}"; do [ -n "$p" ] && kill "$p" 2>/dev/null || true; done
  docker rm -f dv-anvil >/dev/null 2>&1 || true
}
trap cleanup EXIT INT TERM
wait_http() { for _ in $(seq 1 60); do curl -s -o /dev/null -m 2 "$@" && return 0; sleep 1; done; echo "não subiu: $*" >&2; exit 1; }
rpc() { curl -s -H 'content-type: application/json' -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"$2\",\"params\":$3}" "$1"; }

# DNS que não resolve robinhood.com: usa o proxy local.
if ! getent hosts rpc.testnet.chain.robinhood.com >/dev/null; then
  node scripts/rpc-proxy.mjs >.data/proxy.log 2>&1 & PIDS+=($!)
  RH=http://127.0.0.1:8548
  wait_http "$RH"
fi

[ -d node_modules ] || pnpm install --frozen-lockfile
echo "== compilando contratos"; scripts/forge.sh build >.data/forge.log 2>&1 || { tail -20 .data/forge.log; exit 1; }

if [ "$MODE" = local ]; then
  export RPC_URL=http://127.0.0.1:8546 KEY_FILE="$HOME_DV/local.key"
  [ -f "$KEY_FILE" ] || node -e 'import("viem/accounts").then(a=>require("fs").writeFileSync(process.argv[1],a.generatePrivateKey(),{mode:0o600}))' "$KEY_FILE"
  docker rm -f dv-anvil >/dev/null 2>&1 || true
  docker run -d --name dv-anvil --network host --entrypoint anvil "$IMG" \
    --fork-url "$RH" --chain-id 31337 --block-time 1 --base-fee 10000000 --gas-price 10000000 --host 127.0.0.1 --port 8546 >/dev/null
  wait_http "$RPC_URL"
  WHO=$(node -e 'import("viem/accounts").then(a=>console.log(a.privateKeyToAccount(require("fs").readFileSync(process.argv[1],"utf8").trim()).address))' "$KEY_FILE")
  rpc "$RPC_URL" anvil_setBalance "[\"$WHO\",\"0xde0b6b3a7640000\"]" >/dev/null
else
  export RPC_URL="$RH" KEY_FILE="${KEY_FILE:-$HOME_DV/operator.key}"
  [ -f "$KEY_FILE" ] || { echo "Crie uma chave de TESTE em $KEY_FILE e peça ETH no faucet." >&2; exit 1; }
fi

echo "== publicando contratos novos ($MODE)"
export DEPLOY_OUT=".data/deployment-$MODE.json" DEPLOYMENT=".data/deployment-$MODE.json"
node scripts/deploy-testnet.mjs
echo "== interface"; pnpm run build >.data/build.log 2>&1 || { tail -30 .data/build.log; exit 1; }
node_modules/.bin/next start -H 127.0.0.1 -p "${PORT:-3000}" >.data/app.log 2>&1 & PIDS+=($!)
export APP="http://127.0.0.1:${PORT:-3000}"
wait_http "$APP"
echo "== exemplo de R\$ 100.000 e ataques (uns 6 minutos)"
node scripts/ui-e2e.mjs
if [ "$STAY" = 1 ]; then echo "Interface no ar em $APP — Ctrl+C encerra."; wait "${PIDS[-1]}"; fi
