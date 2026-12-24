# Progresso

Estado inicial (23/12/2026): plano, validação de desenho, arquitetura, tarefas, skill, regras de segurança e de orçamento de crédito e instruções mestras prontos neste repositório público. Nenhum código construído, nada inscrito, nenhum gasto. O crédito do dono também serve ao trabalho dele na Aporia e a outro hackathon: este projeto trabalha com orçamento apertado, conforme `docs/seguranca-e-credito.md`.

Rodada "hackathon" concluída em 24/12/2026. Estado real, bloqueios e próximos passos em `RELATORIO-FINAL.md`. PR #1 segue em rascunho.

## Marcos

- [x] MVP (fases 0–5 de `docs/tarefas.md`)
- [x] H1 guia com balões · H2 dados variados na testnet · H3 conta de custo e simulador
- [x] H4 sacado assina com chave própria (EIP-712) · H7 prova pública exportável · H8 demo e pitch · H9 kit de validação
- [~] H5 USDG oficial: ensaiado em fork; **bloqueado na testnet por saldo (0 de 2 USDG)**
- [~] H6 Stylus: testado nas duas testnets; **ativação pausada**; motor Rust roda em Nitro local

## Armadilha

`target/` do Rust dentro do repositório faz o `next build` estourar a memória. `scripts/check.sh` já compila fora.

## Retomada local

- Devnode: `docker run -d --rm --name dv-devnode -p 127.0.0.1:8547:8547 offchainlabs/nitro-node:v3.11.1-8512b8c --dev --http.addr 0.0.0.0 --http.api=net,web3,eth,debug,arb`, depois subir ArbOS para 61 e permitir 4 fragmentos (`ArbOwner`, conta pública de dev da documentação Arbitrum).
- Depois do devnode: `scripts/devnode-up.mjs`, `scripts/clone-deployer.mjs`, `scripts/deploy.sh`, `scripts/demo.mjs`.
- `pnpm dev` / `pnpm start` (`scripts/web.mjs`) ligam `scripts/rpc-proxy.mjs` sozinhos se o DNS não resolver `*.robinhood.com`.
- Revisão visual feita com o Chrome do Windows em modo headless; a tela de erro e o "Tentar de novo" foram testados lá.
