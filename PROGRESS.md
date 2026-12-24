# Progresso

Estado inicial (23/12/2026): plano, validação de desenho, arquitetura, tarefas, skill, regras de segurança e de orçamento de crédito e instruções mestras prontos neste repositório público. Nenhum código construído, nada inscrito, nenhum gasto. O crédito do dono também serve ao trabalho dele na Aporia e a outro hackathon: este projeto trabalha com orçamento apertado, conforme `docs/seguranca-e-credito.md`.

Concluído. O que falta para produção está em `RELATORIO-FINAL.md`. PR #1 segue em rascunho para o dono revisar.

## Marcos

- [x] Fase 0 — desenho validado (`docs/decisoes/0001-validacao-desenho.md`, sem FATAL)
- [x] Fase 1 — verificações, contrato em testnet (porte Solidity) e session key com teto falhando em transação real
- [x] Fase 2 — motor Stylus + mock mUSDG; 6 testes do núcleo e 16 do motor passando (ataque 2, da session key, é da fase 3)
- [x] Fase 3 — agente (`agent/`) com preço explicável e session key provada no testnet
- [x] Fase 4 — interface Next.js ligada à testnet, exercitada por `scripts/ui-e2e.mjs` (redesenho "borderô vivo" revisado no Chrome, capturas em `docs/screenshots/`)
- [x] Fase 5 — `pnpm demo` (local e `--testnet`) e `RELATORIO-FINAL.md`

## Bloqueios

Nenhum ativo. Stylus em testnet pública segue pausado (contornado pela decisão 0002); ETH de teste recebido.

## Retomada local

- Devnode: `docker run -d --rm --name dv-devnode -p 127.0.0.1:8547:8547 offchainlabs/nitro-node:v3.11.1-8512b8c --dev --http.addr 0.0.0.0 --http.api=net,web3,eth,debug,arb`, depois subir ArbOS para 61 e permitir 4 fragmentos (`ArbOwner`, conta pública de dev da documentação Arbitrum).
- `scripts/clone-deployer.mjs`, `scripts/deploy.sh`, `scripts/demo.mjs` (variáveis no topo de cada um). Falta juntar em um comando único (fase 5).
- `pnpm dev` / `pnpm start` (`scripts/web.mjs`) ligam `scripts/rpc-proxy.mjs` sozinhos se o DNS não resolver `*.robinhood.com`.
- Revisão visual feita com o Chrome do Windows em modo headless; a tela de erro e o "Tentar de novo" foram testados lá.
