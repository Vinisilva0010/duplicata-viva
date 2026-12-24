# Prova pública — Robinhood Chain testnet (46630), 24/12/2026

**A lista atual, relida na rede, está em [`prova/pacote.md`](prova/pacote.md)** (motor `0x846beab638c6fb0619bb6daf80d211d5f28a7cc3`, mUSDG mock `0x41c3be2afb43005e894f4806c247edc037cff244`, fontes verificadas). Stylus: [`prova-stylus.json`](prova-stylus.json). USDG oficial: só em fork (bloqueio no relatório).

A matriz de session key abaixo foi feita no motor anterior (`0xc073f3871efaa48c1d185259c97637df12a8500f`).

## Session key do agente (ZeroDev permissions em Kernel 3.1)

Conta do agente: [0xE207eD7177A4481ed5B38Fb1B7f75ab2b8ace26d](https://explorer.testnet.chain.robinhood.com/address/0xE207eD7177A4481ed5B38Fb1B7f75ab2b8ace26d). Política: só `Engine.bid`, para um sacado, adiantamento ≤ R$ 95.000, garantia ≤ R$ 5.000 (escala 1 mUSDG = R$ 5 simulados), com validade. O teto do contrato foi deixado folgado de propósito, para a recusa vir só da política. Auto-bundling: `handleOps` enviado por carteira do projeto, sem bundler externo.

| Tentativa | Resultado | Transação |
|---|---|---|
| lance dentro do limite (R$ 93.800 + garantia R$ 5.000) | aceito | [0xca60a2af…](https://explorer.testnet.chain.robinhood.com/tx/0xca60a2aff8476b3126fb49d593a957746b14b7267c553274ec5a55ad71f469d4) |
| adiantamento acima do teto (R$ 96.000 > 95.000) | recusado na validação: AA23 reverted | [0xc5aaa5da…](https://explorer.testnet.chain.robinhood.com/tx/0xc5aaa5da235b5f6e727b9c9c40448a1762136823a5375f420960d007434944ab) |
| garantia acima do teto (R$ 6.000 > 5.000) | recusado na validação: AA23 reverted | [0xd6873819…](https://explorer.testnet.chain.robinhood.com/tx/0xd687381941b4340cd16a4889028d051c08e7608ab8b18bae024c32da8babd2ee) |
| outro sacado | recusado na validação: AA23 reverted | [0x8b99ac19…](https://explorer.testnet.chain.robinhood.com/tx/0x8b99ac1995e5cd431cfce2b1ae4939821d7c00bccfd976ed57c4d668d31bfe6b) |
| outro método (approve no token) | recusado na validação: AA23 reverted | [0x639be1a3…](https://explorer.testnet.chain.robinhood.com/tx/0x639be1a314c2b1afd4f8666f199688733bea2797ce33bba61c2d8a11785195a5) |
| session key expirada | recusado na validação: AA22 expired or not due | [0xdeb5222c…](https://explorer.testnet.chain.robinhood.com/tx/0xdeb5222cc8a346d468fa1ab47b2882826cf45b33510a77e450aaca4b7194c1c5) |
| controle no mesmo leilão, dentro do limite | aceito | [0x4d3b2124…](https://explorer.testnet.chain.robinhood.com/tx/0x4d3b21240b4972a0cc8ba26115f6e9190a7e25aca9735fb7a9b512cb0cd295da) |
| revogação pelo dono (invalidateNonce) | aceito | [0x54636daf…](https://explorer.testnet.chain.robinhood.com/tx/0x54636daff87d80a49cb4b0533e8a61ba7747e1e22e58b0d064639e4170c2789a) |
| lance depois da revogação | recusado na validação: AA23 reverted | [0x33cdf03a…](https://explorer.testnet.chain.robinhood.com/tx/0x33cdf03a8ba8724e97b260d5ef21bc8c3154a982f5e5a17de00281f5e8a1e964) |

Revogar: o dono chama `invalidateNonce(currentNonce()+1)` na própria conta. Reproduzir: `node scripts/session-demo.mjs`.
