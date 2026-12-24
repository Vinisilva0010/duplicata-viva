# 0002 — Ativação Stylus pausada nas testnets públicas

Data: 24/12/2026. Status: **decidido pelo dono: alternativa A**, com porte mínimo, sem funcionalidade nova. Rust/Stylus continua sendo a referência; `contracts/solidity` só muda para acompanhá-la.

## Fato

`ArbWasm.activationGas()` (precompile `0x…71`, seletor `0x2278c278`) devolve `0xffffffffffffffff` no Robinhood Chain testnet (46630) e no Arbitrum Sepolia (421614). `cargo stylus check` falha nas duas com "Stylus activations appear to be paused on this chain", inclusive para o token mock de 9–15 KB. Nenhum contrato Stylus **novo** pode ser ativado em testnet pública.

O aviso oficial (https://docs.arbitrum.io/notices/stylus-activation-pause-notice) cita só Arbitrum One e Nova, pausa de 02/10/2026, sem data de volta. A premissa "motor em Stylus publicado em testnet" não se cumpre hoje.

Reconferir: `cargo stylus check -e <rpc>` em `contracts/engine`.

## O que foi provado assim mesmo

Num devnode Nitro local (`offchainlabs/nitro-node:v3.11.1-8512b8c`, ArbOS elevada para 61, a mesma das testnets), o motor Stylus publica em 2 fragmentos e roda o ciclo do exemplo com os ataques (`scripts/demo.mjs`). Isso é **local**, não é testnet.

## Alternativas

- **A (recomendada):** portar o motor para Solidity, com a mesma ABI e os mesmos casos de teste, e publicar no Robinhood testnet. O motor Rust/Stylus continua no repositório, demonstrado no devnode. Ganha prova pública e session key contra o contrato real. Custa duas implementações para manter.
- **B:** só Stylus, demo no devnode local, publicar quando a ativação voltar. Mais barato; sem prova pública do mecanismo.

É o critério (e) da decisão 0001. Executado em 24/12/2026: ver `docs/prova-testnet.md`.
