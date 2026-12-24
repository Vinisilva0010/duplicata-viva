# Verificações oficiais

Consultadas em 23/12/2026. Não repetir estas buscas; registrar aqui o que for novo.

> O DNS local da máquina de desenvolvimento não resolvia `*.robinhood.com`. As consultas de leitura usaram `curl --doh-url https://cloudflare-dns.com/dns-query`, sem alterar a configuração do sistema.

## Robinhood Chain testnet (rede principal escolhida)

| Item | Valor | Fonte |
|---|---|---|
| Chain ID | 46630 (`0xb626`) | https://docs.robinhood.com/chain/connecting/ e `eth_chainId` |
| RPC público (limitado) | https://rpc.testnet.chain.robinhood.com | idem |
| Explorer | https://explorer.testnet.chain.robinhood.com | idem |
| Faucet de ETH | https://faucet.testnet.chain.robinhood.com (verificação de navegador; respondeu 429 a cliente automático) | teste direto |
| ERC-4337 | "first-class support" | https://docs.robinhood.com/chain/ |
| Stylus | `ArbWasm.stylusVersion()` = 3 — **mas ativação de contrato novo está pausada** (ver abaixo) | `eth_call` em `0x…71` |

## Arbitrum Sepolia (alternativa)

Chain ID 421614, RPC https://sepolia-rollup.arbitrum.io/rpc, `stylusVersion()` = 3.

## Contratos de account abstraction (código presente nas duas redes, por `eth_getCode`)

| Contrato | Endereço |
|---|---|
| EntryPoint 0.7 | `0x0000000071727De22E5E9d8BAf0edAc6f37da032` |
| Kernel 3.1 factory | `0xaac5D4240AF87249B3f71BC8E4A2cae074A3E419` |
| Kernel meta factory | `0xd703aaE79538628d27099B8c4f621bE4CCd142d5` |
| Kernel 3.1 implementação | `0xBAC849bB641841b44E965fB01A4Bf5F074f84b4D` |
| ECDSA signer | `0x6A6F069E2a08c2468e7724Ab3250CdBFBA14D4FF` |
| CallPolicy 0.0.4 | `0x9a52283276A0ec8740DF50bF01B28A80D880eaf2` |
| TimestampPolicy | `0xB9f8f524bE6EcD8C945b1b87f9ae5C192FdCE20F` |

## USDG (Paxos)

Fonte: https://docs.paxos.com/guides/stablecoin/usdg/testnet

- Robinhood testnet: `0x7E955252E15c84f5768B83c41a71F9eba181802F` (na cadeia: símbolo `USDG`, 6 casas).
- Arbitrum Sepolia: `0xFFC95faa3d63Cde504a05B567C600B78C0b41892`.
- Faucet: https://faucet.paxos.com/ (valor por pedido não publicado na página lida).

**Decisão:** o exemplo de R$ 100.000 precisa de cerca de 20.000 USDG, fora do alcance de faucet. O demo usa um ERC-20 próprio **rotulado "mock"** (`mUSDG`). O motor aceita o endereço do token no deploy, então pode ser apontado para o USDG oficial.

## Arbitrum Stylus

- https://docs.arbitrum.io/stylus/quickstart: Rust 1.91+, `cargo install --force cargo-stylus`, Docker para `cargo stylus check` e devnode.
- A mesma página avisa: ativações de novos contratos Stylus **pausadas em Arbitrum One e Nova** (mainnet) pelo Security Council. Testnets não são citadas. Relevante para produção.
- crates.io: `stylus-sdk` 0.10.10, `cargo-stylus` 0.10.10.

## ZeroDev (permissões / session keys)

- https://docs.zerodev.app/smart-accounts/permissions/policies/call: `CallPolicyVersion.V0_0_4`, restrição por argumento (`EQUAL`, `LESS_THAN_OR_EQUAL` etc.), pacote `@zerodev/permissions/policies`.
- npm: `@zerodev/sdk` 5.5.12, `@zerodev/permissions` 5.6.5, `@zerodev/ecdsa-validator` 5.4.9, `viem` 2.58.15.
- Bundler/paymaster hospedados pelo ZeroDev exigem conta de projeto. **Não usamos**: os contratos Kernel já estão na rede e o projeto envia a `UserOperation` direto ao `EntryPoint.handleOps` com uma carteira própria (auto-bundling).

## Achados de 24/12/2026 (direto na cadeia)

- Ativação Stylus pausada no Robinhood testnet e no Arbitrum Sepolia: `activationGas()` = 2^64−1. Ver `docs/decisoes/0002-stylus-ativacao-pausada.md`.
- ArbOS 61 nas duas; `getMaxStylusContractFragments()` = 4. O motor tem 28,5 KB (2 fragmentos).
- Build: `alloy-*` e `syn-solidity` fixados em 1.5.7 (1.8 quebra o `stylus-proc` 0.10.10). Binaryen não é necessário.
- Máquina com 3,7 GB de RAM: usar `CARGO_BUILD_JOBS=3`.

## Rodada de 24/12/2026 (hackathon)

- Stylus: `cargo stylus check` e transação de ativação nas testnets: pausado. `docs/prova-stylus.json`.
- USDG: contrato oficial conferido na rede (símbolo USDG, 6 casas); saldo da carteira de teste 0.
- Juros: BCB SGS 20719, API `api.bcb.gov.br/dados/serie/bcdata.sgs.20719/dados`: 18,28% a.a. em 10/2026.
- Concorrentes: `docs/preco-e-concorrentes.md`.
