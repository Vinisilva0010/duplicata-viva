#!/usr/bin/env bash
# Publica o mock mUSDG e o motor. Uso:
#   RPC_URL=... KEY_FILE=/caminho/fora/do/repo scripts/deploy.sh
# Opcional: DEPLOYER_ADDRESS (StylusDeployer), GRACE_SECS.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${RPC_URL:?}" "${KEY_FILE:?}"
export CARGO_BUILD_JOBS="${CARGO_BUILD_JOBS:-3}"
DEPLOYER=()
[ -n "${DEPLOYER_ADDRESS:-}" ] && DEPLOYER=(--deployer-address "$DEPLOYER_ADDRESS")
WHO=$(node -e 'import("viem/accounts").then(a=>console.log(a.privateKeyToAccount(require("fs").readFileSync(process.argv[1],"utf8").trim()).address))' "$KEY_FILE")
addr() { grep -oiE 'deployed code at address: .*0x[0-9a-f]{40}' | grep -oE '0x[0-9a-fA-F]{40}' | tail -1; }
plain() { sed 's/\x1b\[[0-9;]*m//g'; }
TOKEN=$(cd contracts/musdg && cargo stylus deploy --no-verify -e "$RPC_URL" --private-key-path "$KEY_FILE" 2>&1 | plain | tee /dev/stderr | addr)
ENGINE=$(cd contracts/engine && cargo stylus deploy --no-verify -e "$RPC_URL" --private-key-path "$KEY_FILE" "${DEPLOYER[@]}" \
  --constructor-args "$WHO" "$TOKEN" "$WHO" "${GRACE_SECS:-5}" 10000000 2>&1 | plain | tee /dev/stderr | addr)
echo "TOKEN=$TOKEN"
echo "ENGINE=$ENGINE"
