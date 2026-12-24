# Duplicata Viva

Leilão de duplicatas brasileiras confirmadas pelo sacado, precificado por agentes com garantia própria de primeira perda e limite executável, financiado em frações pequenas em USDG sobre Arbitrum/Robinhood Chain, com motor de risco em Rust via Stylus e prova pública de cada etapa.

Estado: plano e instruções prontos para o Claude Code construir em loop. Comece por `CLAUDE.md`. O mecanismo completo está em `docs/plano.md`; o andamento em `PROGRESS.md`; a entrega final será `RELATORIO-FINAL.md`.

Somente testnet. Registradora, Pix, hedge cambial e histórico semeado são simulados e rotulados como simulados até existir parceiro real. Nada aqui é oferta de investimento.

## Estado atual (24/12/2026)

- Funciona: motor de leilão/risco em Rust (Stylus) com testes, e o ciclo do exemplo num **devnode Nitro local**.
- **Em testnet pública (Robinhood Chain):** porte Solidity mínimo, porque a ativação Stylus está pausada lá (`docs/decisoes/0002-stylus-ativacao-pausada.md`). Endereços e transações em `docs/prova-testnet.md`.
- `mUSDG` é um token **mock**; câmbio, sacado e prazos são **simulados**.
- Testes: `scripts/check.sh`.
