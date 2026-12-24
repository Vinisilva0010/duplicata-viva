#!/usr/bin/env bash
# Roda o que existir de teste/build/lint e falha se algo falhar.
# Atualize conforme a stack real entrar no repositório.
set -euo pipefail
cd "$(dirname "$0")/.."
# Pouca RAM: limita o paralelismo do rustc.
export CARGO_BUILD_JOBS="${CARGO_BUILD_JOBS:-3}"
# Fora do repositório: target dentro dele faz o build da interface estourar a RAM.
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$HOME/.cache/dv-target}"

ran=0

if [ -f Cargo.toml ]; then
  echo "== cargo test =="
  cargo test
  ran=1
fi

# Contratos Stylus podem viver em subpastas com Cargo.toml próprio.
for manifest in contracts/*/Cargo.toml; do
  [ -f "$manifest" ] || continue
  echo "== cargo test ($manifest) =="
  cargo test --manifest-path "$manifest"
  ran=1
done

if [ -f contracts/solidity/foundry.toml ]; then
  echo "== forge test (porte Solidity) =="
  scripts/forge.sh test
  ran=1
fi

if [ -f package.json ]; then
  if [ -f pnpm-lock.yaml ]; then PM=pnpm; elif [ -f yarn.lock ]; then PM=yarn; else PM=npm; fi
  for script in test build lint; do
    if node -e "process.exit(require('./package.json').scripts?.['$script'] ? 0 : 1)" 2>/dev/null; then
      echo "== $PM run $script =="
      $PM run "$script"
      ran=1
    fi
  done
fi

if [ "$ran" -eq 0 ]; then
  echo "Nada para rodar ainda: nenhum Cargo.toml ou package.json com scripts."
  echo "Isto não é prova de qualidade; é só o estado inicial do repositório."
fi
