# Duplicata Viva

Leilão de duplicatas brasileiras confirmadas pelo sacado, precificado por agentes com garantia própria de primeira perda e limite executável, financiado em frações pequenas em USDG sobre Arbitrum/Robinhood Chain, com motor de risco em Rust via Stylus e prova pública de cada etapa.

Estado: plano e instruções prontos para o Claude Code construir em loop. Comece por `CLAUDE.md`. O mecanismo completo está em `docs/plano.md`; o andamento em `PROGRESS.md`; a entrega final será `RELATORIO-FINAL.md`.

Somente testnet. Registradora, Pix, hedge cambial e histórico semeado são simulados e rotulados como simulados até existir parceiro real. Nada aqui é oferta de investimento.

## Estado atual (24/12/2026)

Protótipo em testnet, **sem valor real**. Detalhes e limites em `RELATORIO-FINAL.md`.

- Robinhood Chain testnet: porte Solidity do motor, session key do agente e interface (`docs/prova-testnet.md`).
- Motor de referência em Rust/Stylus: testado e rodando em devnode local; a ativação Stylus está pausada nas testnets públicas (`docs/decisoes/0002-stylus-ativacao-pausada.md`).
- `mUSDG` é token **mock**; câmbio, sacado, notas e prazos são **simulados**.

## Rodar

```
pnpm install --frozen-lockfile
pnpm dev               # interface em http://127.0.0.1:3000 lendo a testnet (liga o proxy de DNS sozinho)
pnpm demo              # fork local da testnet, sem saldo nem conta
pnpm demo --testnet    # precisa de ETH de teste (variáveis em .env.example)
scripts/check.sh       # testes e build
```
