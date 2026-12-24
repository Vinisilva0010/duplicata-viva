#!/usr/bin/env bash
# forge da imagem oficial, fixada por digest, no porte Solidity.
set -euo pipefail
cd "$(dirname "$0")/../contracts/solidity"
mkdir -p "$HOME/.cache/dv-forge"
IMG=ghcr.io/foundry-rs/foundry@sha256:043752653d5be351c71709091b3db97c4421c907eb40ea294195e7f532aadf46
exec docker run --rm ${FORGE_DOCKER_ARGS:-} -u "$(id -u):$(id -g)" -e HOME=/h -v "$HOME/.cache/dv-forge:/h" -v "$PWD:/app" -w /app --entrypoint forge "$IMG" "$@"
