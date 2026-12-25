# Duplicata Viva

**An on-chain auction for Brazilian trade invoices (*duplicatas*) that the buyer has signed for, where pricing agents must lock their own first-loss collateral to win.**

> Testnet prototype. No real money, no investment offer, no users yet, not production ready.

![Home screen on desktop: auction board, agent A versus agent B, and the default waterfall](docs/screenshots/readme-desktop.png)

<img src="docs/screenshots/readme-mobile.png" width="320" alt="Home screen on a 390 px mobile viewport">

The interface is in Brazilian Portuguese, the language of its intended users. Screenshots are the running app reading testnet data.

## Run it

On Ubuntu with Node.js 22 or newer:

```bash
git clone https://github.com/Vinisilva0010/duplicata-viva && cd duplicata-viva && ./start.sh
```

Then open http://127.0.0.1:3000 and click **Ver como funciona** (a seven-step tour).

A fresh clone is **read-only**: it shows live testnet data but has no keys to send transactions. To click through the whole flow, run the local demo, which also needs Docker (with access to your user):

```bash
docker pull ghcr.io/foundry-rs/foundry:stable
corepack pnpm demo        # fresh local chain forked from the testnet, seeded; about 8 minutes to prepare
```

If your DNS cannot resolve `robinhood.com`, both commands start a local RPC proxy automatically.

## How it works

1. A supplier registers an invoice. A duplicate of the same invoice is rejected.
2. The buyer signs it (EIP-712) with their own key. Without that signature no auction opens.
3. Agents bid an advance plus collateral. Score = advance + ½ collateral. In the worked example, A (R$ 93,800 + R$ 5,000 = 96,300) beats B (R$ 94,200 + R$ 3,000 = 95,700) although B advances more.
4. Investors fund fractions; escrow releases only when the buyer has confirmed, the auction has closed and funding is complete.
5. If the buyer pays R$ 96,000 of R$ 100,000, R$ 4,000 is cut from the agent's collateral before investors lose anything, and investors receive R$ 98,760.

## What is real

On Robinhood Chain testnet (chain id 46630):

- Auction engine [`0x846beab638c6fb0619bb6daf80d211d5f28a7cc3`](https://explorer.testnet.chain.robinhood.com/address/0x846beab638c6fb0619bb6daf80d211d5f28a7cc3), source verified on the explorer. It is a **Solidity port**.
- Buyer signature, duplicate rejection, escrow, collateral slashing and capped, expiring, revocable agent session keys (ZeroDev).
- Demo invoices in varied states, created by real testnet transactions.

The reference engine is written in Rust for Arbitrum Stylus. It runs on a **local** Nitro devnode only, because Stylus activation was paused on both public testnets when tried on 2026-12-24 ([evidence](docs/prova-stylus.json)).

## What is mock or simulated

| Item | Status |
|---|---|
| Token `mUSDG` | **Mock.** Not the official USDG. |
| Companies, buyers, invoices | Fictitious |
| Risk grade, FX rate (R$ 5.00), FX hedge, payment in BRL | Simulated |
| Invoice registry (registradora), Pix | Simulated, no partner |
| Time to maturity in the default scenario | Compressed |
| Supplier, investor and agent wallets | Disposable test wallets on one machine |

The official USDG flow has only been run on a fork of the testnet; the test wallet has no USDG on the real testnet.

## Proof and tests

| Recorded on testnet | Transaction |
|---|---|
| Same invoice registered twice → rejected | [`0xe18aa15e…`](https://explorer.testnet.chain.robinhood.com/tx/0xe18aa15ee0a639f599b6370dfbf882cb4b5ea1b8b477ae71b91213c713f1dbf9) |
| Buyer signs with their own key; platform only relays | [`0xd6ed70af…`](https://explorer.testnet.chain.robinhood.com/tx/0xd6ed70afd14850d1faaa1fd8f1337fd46fd09de0720825199a531a15b6799b86) |
| Agent key tries collateral above its cap → rejected | [`0x45aa95b4…`](https://explorer.testnet.chain.robinhood.com/tx/0x45aa95b4b0f3cbd4b68b5cd0b420b21c07bd4dd41c7f1b2161e11aab200c371d) |
| Agent B bids | [`0x3eedf8fd…`](https://explorer.testnet.chain.robinhood.com/tx/0x3eedf8fdfa86d200419c6dee33772b384d7ebfb4a65aa2e3a5e1fc9a16e1701f) |
| Agent A outbids with more collateral | [`0xbcb60ce8…`](https://explorer.testnet.chain.robinhood.com/tx/0xbcb60ce8eaf664ea304c6450ca1295d5107d085d380dc05a34cd09e47ae0d140) |
| Bid before the buyer confirmed → rejected | [`0xa4295f14…`](https://explorer.testnet.chain.robinhood.com/tx/0xa4295f144885789e911ce7e77d9b554381f64be09ed98287de1c63a99dfe3ffd) |
| Signature from someone who is not the buyer → rejected | [`0x8589d23c…`](https://explorer.testnet.chain.robinhood.com/tx/0x8589d23cb2849415dd1ea7d6f7b964eedba4e52fc452fcaa67ff8d5e13527236) |
| Payout before full funding → rejected | [`0x98ceadbf…`](https://explorer.testnet.chain.robinhood.com/tx/0x98ceadbf10c0d341166505cfcf786f2d5a7f1b1b12bf27361bc3be47d70463e6) |
| Buyer underpays; collateral is slashed first | [`0x2149d5be…`](https://explorer.testnet.chain.robinhood.com/tx/0x2149d5be3a619703e59280f2e244aec15e1d8545b23ec593d155bcdc7792acf3) |

The full list, including the session key limit matrix (run against an earlier engine deployment), is in [docs/prova/pacote.md](docs/prova/pacote.md). `node scripts/prova-export.mjs` re-reads every transaction from the network; 18 of 18 matched on the last run.

Tests: 6 Rust core, 20 Stylus engine, 22 Solidity, 3 agent pricing. `scripts/check.sh` runs them and the production build (needs Rust and Docker). `corepack pnpm demo --e2e` drives the full cycle through the interface forms on a local chain.

## Limits

- **Price does not compete yet.** The worked example costs the supplier 3.45% a month, against a 1.41% market average published by Brazil's central bank ([analysis](docs/preco-e-concorrentes.md)). Reverse auctions for receivables already exist (Monkey, Líber, Antecipa Fácil).
- The operator registers invoices and says which wallet belongs to the buyer, so a dishonest operator could invent one.
- 3–5% collateral covers only the first loss. Supplier and buyer colluding is not prevented.
- The interface has no authentication. Run it on localhost; do not deploy it to a server.
- No audit, no legal opinion, no KYC, no registry integration.
- Mobile was checked in a 390 px Chrome viewport, not on real devices, Safari or Firefox. Signing through a browser wallet extension is untested.

Details (in Portuguese): [RELATORIO-FINAL.md](RELATORIO-FINAL.md).

## Next validation step

Nobody outside the project has tried or reviewed the idea. The next step is to find out whether it solves a paid problem: ten 15-minute conversations by 2027-01-20 (accountants, suppliers, anchor buyers, factoring or FIDC operators), looking for three repeated expensive pains and one dated commitment. The key question for buyers and financiers: **would a buyer sign, and would that signature lower the discount?** Scripts and scoring sheet: [docs/validacao-campo.md](docs/validacao-campo.md).
