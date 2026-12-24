# Prova pública — Robinhood Chain testnet (46630), 24/12/2026

Motor: **porte Solidity** (referência em Rust/Stylus; ver decisão 0002). Token **mUSDG é MOCK**. Câmbio, sacado, nota e prazo são **simulados**. Todas as carteiras são de teste e controladas pelo projeto.

| Contrato (fonte verificado) | Endereço |
|---|---|
| Engine | [0xc073f3871efaa48c1d185259c97637df12a8500f](https://explorer.testnet.chain.robinhood.com/address/0xc073f3871efaa48c1d185259c97637df12a8500f) |
| mUSDG (mock) | [0xecee5a2c948296be478f5bef3aa06827cb62f311](https://explorer.testnet.chain.robinhood.com/address/0xecee5a2c948296be478f5bef3aa06827cb62f311) |

| Passo | Resultado | Transação |
|---|---|---|
| mesma duplicata de novo | Duplicate | [0xb9c5276f…](https://explorer.testnet.chain.robinhood.com/tx/0xb9c5276fc71e1953ffda3188de127da234720b782bfc891c51b5c96632ec6065) |
| lance sem confirmação do sacado | WrongState | [0x281921e3…](https://explorer.testnet.chain.robinhood.com/tx/0x281921e3cba4e58a000d0600513a5c7b833eb078c292383ab2f4c7e6dc456258) |
| repasse antes de completar o financiamento | NotFunded | [0x2c3e9ae5…](https://explorer.testnet.chain.robinhood.com/tx/0x2c3e9ae5589aeb63b69c882bb4f0c788847e470520335611a8e2a4877d2fa130) |
| liquidação: garantia cortada em R$ 4.000 | sucesso | [0x397d9f87…](https://explorer.testnet.chain.robinhood.com/tx/0x397d9f876aa6cc1997bae9503cb88286c44720fd96102c29de6c45998542db8a) |

Reproduzir: `node scripts/demo.mjs` (variáveis no topo do arquivo).
