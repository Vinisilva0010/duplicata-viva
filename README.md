# Duplicata Viva

Leilão de duplicatas brasileiras que o sacado confirmou com a própria assinatura. Agentes dão preço travando garantia de primeira perda, com chave de limite imposto pela cadeia; investidores financiam em frações.

**Protótipo em testnet, sem valor real e sem oferta de investimento.** Na Robinhood Chain testnet o motor é um porte Solidity; a referência em Rust/Stylus roda em Nitro local porque a ativação está pausada. O token é mock (`mUSDG`), não o USDG oficial. Empresas, sacados, notas, câmbio e prazos comprimidos são simulados. Ninguém usa isto ainda.

## Rodar

```
pnpm install --frozen-lockfile
pnpm dev               # interface em http://127.0.0.1:3000 lendo a testnet (liga o proxy de DNS sozinho)
pnpm demo              # cadeia local nova, semeada (uns 8 min para preparar); sem saldo nem conta
pnpm demo --e2e        # teste do ciclo pela interface
pnpm demo --testnet    # precisa de ETH de teste (variáveis em .env.example)
scripts/check.sh       # testes e build
```

## O que conferir

- Guia na tela: botão **Ver como funciona**.
- Demo de 90 segundos e pitch: `docs/demo-e-pitch.md`.
- Prova pública: tela **Prova pública** e `docs/prova/pacote.md`.
- Preço e concorrentes: `docs/preco-e-concorrentes.md`.
- Capturas: `docs/screenshots/`.
- Estado real e bloqueios: `RELATORIO-FINAL.md`.
