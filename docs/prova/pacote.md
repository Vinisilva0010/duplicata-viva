# Pacote de prova — Robinhood Chain testnet (46630)

Gerado em 2026-12-24T17:35:22.247Z relendo cada transação na rede. mUSDG é **mock**; motor é o porte Solidity.

- Motor: [0x846beab638c6fb0619bb6daf80d211d5f28a7cc3](https://explorer.testnet.chain.robinhood.com/address/0x846beab638c6fb0619bb6daf80d211d5f28a7cc3)
- mUSDG (mock): [0x41c3be2afb43005e894f4806c247edc037cff244](https://explorer.testnet.chain.robinhood.com/address/0x41c3be2afb43005e894f4806c247edc037cff244)

## Contrato

| O que foi tentado | Resultado | Detalhe | Transação |
|---|---|---|---|
| Mesma duplicata registrada de novo | recusada | Duplicate | [0xe18aa15e…](https://explorer.testnet.chain.robinhood.com/tx/0xe18aa15ee0a639f599b6370dfbf882cb4b5ea1b8b477ae71b91213c713f1dbf9) |
| Sacado assina com a própria chave; a plataforma só retransmite | sucesso | duplicata #1 | [0xd6ed70af…](https://explorer.testnet.chain.robinhood.com/tx/0xd6ed70afd14850d1faaa1fd8f1337fd46fd09de0720825199a531a15b6799b86) |
| Session key: garantia de R$ 6.000 acima do teto de R$ 5.000 | recusada | AA23 reverted, 0x59d52e40) | [0x45aa95b4…](https://explorer.testnet.chain.robinhood.com/tx/0x45aa95b4b0f3cbd4b68b5cd0b420b21c07bd4dd41c7f1b2161e11aab200c371d) |
| Agente B dá lance pela session key | sucesso | adianta R$ 94.200, garantia R$ 3.000 | [0x3eedf8fd…](https://explorer.testnet.chain.robinhood.com/tx/0x3eedf8fdfa86d200419c6dee33772b384d7ebfb4a65aa2e3a5e1fc9a16e1701f) |
| Agente A supera com mais garantia | sucesso | adianta R$ 93.800, garantia R$ 5.000 | [0xbcb60ce8…](https://explorer.testnet.chain.robinhood.com/tx/0xbcb60ce8eaf664ea304c6450ca1295d5107d085d380dc05a34cd09e47ae0d140) |
| Lance sem o sacado ter confirmado | recusada | WrongState | [0xa4295f14…](https://explorer.testnet.chain.robinhood.com/tx/0xa4295f144885789e911ce7e77d9b554381f64be09ed98287de1c63a99dfe3ffd) |
| Assinatura de quem não é o sacado | recusada | BadSignature | [0x8589d23c…](https://explorer.testnet.chain.robinhood.com/tx/0x8589d23cb2849415dd1ea7d6f7b964eedba4e52fc452fcaa67ff8d5e13527236) |
| Repasse antes de o financiamento completar | recusada | NotFunded | [0x98ceadbf…](https://explorer.testnet.chain.robinhood.com/tx/0x98ceadbf10c0d341166505cfcf786f2d5a7f1b1b12bf27361bc3be47d70463e6) |
| Sacado paga R$ 96.000: corta R$ 4.000 da garantia; investidores recebem R$ 98.760 | sucesso | duplicata #1 | [0x2149d5be…](https://explorer.testnet.chain.robinhood.com/tx/0x2149d5be3a619703e59280f2e244aec15e1d8545b23ec593d155bcdc7792acf3) |

## Session key (motor 0xc073f3871efaa48c1d185259c97637df12a8500f)

| O que foi tentado | Resultado | Detalhe | Transação |
|---|---|---|---|
| Lance dentro do limite (R$ 93.800 + garantia R$ 5.000) | sucesso | aceito | [0xca60a2af…](https://explorer.testnet.chain.robinhood.com/tx/0xca60a2aff8476b3126fb49d593a957746b14b7267c553274ec5a55ad71f469d4) |
| Adiantamento acima do teto (R$ 96.000 > 95.000) | recusada | recusado na validação: AA23 reverted | [0xc5aaa5da…](https://explorer.testnet.chain.robinhood.com/tx/0xc5aaa5da235b5f6e727b9c9c40448a1762136823a5375f420960d007434944ab) |
| Garantia acima do teto (R$ 6.000 > 5.000) | recusada | recusado na validação: AA23 reverted | [0xd6873819…](https://explorer.testnet.chain.robinhood.com/tx/0xd687381941b4340cd16a4889028d051c08e7608ab8b18bae024c32da8babd2ee) |
| Outro sacado | recusada | recusado na validação: AA23 reverted | [0x8b99ac19…](https://explorer.testnet.chain.robinhood.com/tx/0x8b99ac1995e5cd431cfce2b1ae4939821d7c00bccfd976ed57c4d668d31bfe6b) |
| Outro método (approve no token) | recusada | recusado na validação: AA23 reverted | [0x639be1a3…](https://explorer.testnet.chain.robinhood.com/tx/0x639be1a314c2b1afd4f8666f199688733bea2797ce33bba61c2d8a11785195a5) |
| Session key expirada | recusada | recusado na validação: AA22 expired or not due | [0xdeb5222c…](https://explorer.testnet.chain.robinhood.com/tx/0xdeb5222cc8a346d468fa1ab47b2882826cf45b33510a77e450aaca4b7194c1c5) |
| Controle no mesmo leilão, dentro do limite | sucesso | aceito | [0x4d3b2124…](https://explorer.testnet.chain.robinhood.com/tx/0x4d3b21240b4972a0cc8ba26115f6e9190a7e25aca9735fb7a9b512cb0cd295da) |
| Revogação pelo dono (invalidateNonce) | sucesso | aceito | [0x54636daf…](https://explorer.testnet.chain.robinhood.com/tx/0x54636daff87d80a49cb4b0533e8a61ba7747e1e22e58b0d064639e4170c2789a) |
| Lance depois da revogação | recusada | recusado na validação: AA23 reverted | [0x33cdf03a…](https://explorer.testnet.chain.robinhood.com/tx/0x33cdf03a8ba8724e97b260d5ef21bc8c3154a982f5e5a17de00281f5e8a1e964) |

## Simulado

- token mUSDG
- empresas, notas e sacados
- câmbio R$ 5,00 e hedge
- pagamento em real
- nota de risco
- prazo comprimido

## Ainda falta

- USDG oficial na testnet (carteira sem saldo)
- Stylus em testnet (ativação pausada)
- preço competitivo
- sacado e agente reais
- registradora e parecer jurídico
- auditoria

## Reproduzir

```
pnpm install --frozen-lockfile
pnpm demo            # fork local, sem saldo
node scripts/prova-export.mjs
```
