# Progresso

Estado inicial (23/12/2026): plano, validação de desenho, arquitetura, tarefas, skill, regras de segurança e de orçamento de crédito e instruções mestras prontos neste repositório público. Nenhum código construído, nada inscrito, nenhum gasto. O crédito do dono também serve ao trabalho dele na Aporia e a outro hackathon: este projeto trabalha com orçamento apertado, conforme `docs/seguranca-e-credito.md`.

Próximo passo: session key ZeroDev contra o motor publicado (fase 3), depois interface (fase 4) e demo/relatório (fase 5). Prova: `docs/prova-testnet.md`.

## Marcos

- [x] Fase 0 — desenho validado (`docs/decisoes/0001-validacao-desenho.md`, sem FATAL)
- [ ] Fase 1 — verificações e contrato em testnet (porte Solidity) feitos; falta a session key
- [x] Fase 2 — motor Stylus + mock mUSDG; 6 testes do núcleo e 16 do motor passando (ataque 2, da session key, é da fase 3)
- [ ] Fase 3 — agente com session key limitada
- [ ] Fase 4 — interface completa
- [ ] Fase 5 — demo repetível e relatório final

## Bloqueios

Nenhum ativo. Stylus em testnet pública segue pausado (contornado pela decisão 0002); ETH de teste recebido.

## Retomada local

- Devnode: `docker run -d --rm --name dv-devnode -p 127.0.0.1:8547:8547 offchainlabs/nitro-node:v3.11.1-8512b8c --dev --http.addr 0.0.0.0 --http.api=net,web3,eth,debug,arb`, depois subir ArbOS para 61 e permitir 4 fragmentos (`ArbOwner`, conta pública de dev da documentação Arbitrum).
- `scripts/clone-deployer.mjs`, `scripts/deploy.sh`, `scripts/demo.mjs` (variáveis no topo de cada um). Falta juntar em um comando único (fase 5).
- `scripts/rpc-proxy.mjs`: só se o DNS local não resolver `*.robinhood.com`.
