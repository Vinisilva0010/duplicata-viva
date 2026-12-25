#!/usr/bin/env bash
# Ubuntu, one command: install locked dependencies and open the interface on http://127.0.0.1:3000
set -euo pipefail
cd "$(dirname "$0")"
major=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)
if [ "$major" -lt 22 ]; then
  echo "Node.js 22 or newer is required (https://nodejs.org/en/download)." >&2
  exit 1
fi
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0
corepack pnpm install --frozen-lockfile
exec corepack pnpm dev "$@"
