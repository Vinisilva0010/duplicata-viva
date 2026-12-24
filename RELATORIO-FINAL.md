# Relatório final — Duplicata Viva (24/12/2026)

## Em uma frase

O mecanismo roda de ponta a ponta no Robinhood Chain testnet, com o sacado assinando a dívida com chave própria e cada recusa registrada em transação. Motor na testnet em **Solidity** (a ativação Stylus está pausada); referência em Rust/Stylus com os mesmos casos, rodando em Nitro local. Token mock, empresas fictícias, preço ainda não competitivo e **nenhuma conversa com usuário**.

## Real na testnet (chain 46630)

| O quê | Prova |
|---|---|
| Motor `0x846beab638c6fb0619bb6daf80d211d5f28a7cc3` e mUSDG `0x41c3be2afb43005e894f4806c247edc037cff244`, fontes verificadas | explorer |
| Duplicidade, sacado obrigatório, assinatura EIP-712 do sacado, escrow, corte de garantia | `docs/prova/pacote.md` |
| Session key: acima do teto recusada (motor novo); matriz completa (motor anterior) | `docs/prova/pacote.md` |
| 11 duplicatas de demonstração em estados variados | `scripts/seed.mjs` |

`node scripts/prova-export.mjs` relê as 18 transações na rede; na última execução, 18 de 18 conferiram.

## Real só em fork ou local

- **USDG oficial:** ciclo completo com 1 USDG de face em fork da testnet (`scripts/usdg-proof.mjs`). O investidor aportou 0,938 e recebeu 0,9876.
- **Rust/Stylus:** 30,7 KB em 2 fragmentos, publicado em Nitro local; ciclo com assinatura do sacado.

## Bloqueios exatos

| Bloqueio | Evidência | Próximo passo (dono) |
|---|---|---|
| USDG oficial na testnet: carteira tem 0, faltam 2 USDG | saída de `usdg-proof.mjs` | pedir no https://faucet.paxos.com/ para `0xC558e348a104f32f4c2dFf71509C73858F2c3Db6` e rodar o script |
| Stylus pausado nas duas testnets | `docs/prova-stylus.json`: transação de ativação revertida na Robinhood; `activationGas` = 2^64−1 nas duas | reconferir com `cargo stylus check`; quando abrir, `scripts/deploy.sh` e apontar `deployments/` |
| Arbitrum Sepolia: saldo 0, só simulação | mesmo arquivo | faucet, se quiser a transação lá também |

## Mock ou simulado

mUSDG, empresas, notas, sacados, nota de risco, câmbio (R$ 5,00), hedge, pagamento em real e prazo comprimido no calote. Fornecedor, investidores e agentes são carteiras de teste derivadas de uma chave local. A chave dos sacados fictícios fica em arquivo separado, que o servidor não lê, mas **está na mesma máquina**: a separação é de código, não de pessoas. Com carteira própria (extensão ou chave no navegador), a assinatura vem de fora do servidor.

## Preço

3,45% ao mês no exemplo, contra média de 1,41% do Banco Central (série 20719, 10/2026). Zerar a taxa leva só a 3,25%. Ver `docs/preco-e-concorrentes.md`.

## Testes

Núcleo Rust 6; motor Stylus 20; porte Solidity 22 (inclui assinatura forjada, replay, expiração, prazo esticado, resposta invertida, valor trocado, outra duplicata); preço do agente 3. `scripts/check.sh` passou; `pnpm audit` sem vulnerabilidades conhecidas. `pnpm demo --e2e` percorreu o ciclo pelos formulários. Guia: 15 comportamentos conferidos no Chrome antes do último ajuste de rolagem do passo 1.

## Como rodar

```
pnpm install --frozen-lockfile
pnpm dev               # interface em http://127.0.0.1:3000 lendo a testnet
pnpm demo              # cadeia local nova, semeada, e a interface no ar
pnpm demo --testnet    # contratos novos na testnet, semeados (gasta ETH de teste)
pnpm demo --e2e        # teste do ciclo pela interface
scripts/check.sh
```

Numa máquina nova, sem a chave em `~/.duplicata-viva`, a interface lê a testnet mas não assina; use `pnpm demo` (local).

## Limitações

- O operador cadastra o sacado e calcula o HMAC: pode inventar uma duplicata, e é ele quem diz qual carteira é a do sacado.
- A interface não tem autenticação e só atende `127.0.0.1`. Não publicar em servidor.
- Garantia de 3% a 5% cobre só a primeira perda. Conluio fornecedor + sacado passa.
- Celular testado em emulação de 390 px no Chrome; não em aparelho real, Safari ou Firefox. A assinatura por extensão de carteira **não foi testada** (só a chave no navegador e a assinatura colada).
- O preço dos agentes sobe para um sacado que já pagou a menos; na testnet semeada, novo lance no sacado âncora sai diferente do exemplo.
- Fração mínima publicada: 10 mUSDG (o plano fala em US$ 50).
- Leitura de todos os eventos a cada carga; serve para demo. Sem auditoria.

## Para produção

Sacado âncora e operador de agente reais (`docs/validacao-campo.md`), preço que feche, registradora e cessão, parecer BCB/CVM, KYC, câmbio ou stablecoin de real, autenticação, índice de eventos e auditoria.

Nenhuma inscrição, conta, gasto real ou mainnet. Ninguém foi contatado. Datas e regras do hackathon não foram verificadas.
