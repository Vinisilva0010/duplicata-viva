# Relatório final — Duplicata Viva (24/12/2026)

## Em uma frase

O mecanismo funciona de ponta a ponta no Robinhood Chain testnet, **com o motor em Solidity**, porque a ativação Stylus está pausada nas testnets públicas; o motor de referência em Rust/Stylus passa nos mesmos casos e roda em devnode local. Nada aqui é produto financeiro: token mock, câmbio, sacado, notas e prazos simulados.

## Real em testnet

| O quê | Prova |
|---|---|
| Trava de duplicidade, confirmação do sacado, leilão com garantia, escrow, frações, cascata | contrato com fonte verificado e transações em `docs/prova-testnet.md` |
| Session key ZeroDev (Kernel 3.1): só `bid`, um sacado, tetos, validade; revogação | 6 recusas reais na validação do EntryPoint, mais um controle aceito |
| Interface lendo e escrevendo na rede | `scripts/ui-e2e.mjs` percorreu o ciclo pelos formulários |

Contratos da prova: motor `0xc073f3871efaa48c1d185259c97637df12a8500f`, mUSDG (mock) `0xecee5a2c948296be478f5bef3aa06827cb62f311` (chain 46630, arquivo `deployments/46630.json`). `pnpm demo --testnet` publica um par novo e grava em `.data/`.

## Real só localmente

Motor Rust/Stylus (`contracts/engine`): 28,5 KB em 2 fragmentos; publicado e exercitado num Nitro local com ArbOS 61 (`scripts/demo.mjs`). **Nunca foi publicado em testnet pública.**

## Mock ou simulado

- **mUSDG** é um ERC-20 nosso. O USDG oficial existe na testnet (`0x7E955252E15c84f5768B83c41a71F9eba181802F`), mas o exemplo precisa de ~20.000 tokens, fora do alcance do faucet. Não foi testado com o token oficial.
- Câmbio fixo de R$ 5,00, hedge (não existe; custo de ~1,5% em 60 dias é premissa não verificada), nota de risco do sacado, pagamento em real, notas e documentos.
- Prazo de 60 dias é dado de preço; na cadeia o vencimento é comprimido em minutos.
- Todos os papéis (operador, fornecedor, sacado, investidores, agentes) são carteiras de teste derivadas de uma única chave local. A "disputa" entre agentes é entre duas estratégias nossas.

## Testes e build

- Núcleo Rust: 6. Motor Stylus: 16. Porte Solidity: os mesmos 16. Preço do agente: 3 (inclui nunca propor acima do teto).
- Os sete ataques do plano: 1, 3, 4, 5, 6 e 7 em teste de contrato; 2 (session key) em transação de testnet.
- `scripts/check.sh` roda testes e build; `pnpm audit` sem vulnerabilidades conhecidas (há override de `bn.js`).

## Como rodar

```
pnpm install --frozen-lockfile
pnpm demo              # fork local da testnet; sem saldo nem conta (~7 min)
pnpm demo --testnet    # deploy novo na testnet; precisa de ETH de teste
pnpm dev               # só a interface, contra deployments/46630.json
scripts/check.sh
```

Precisa de Node 22, pnpm, Docker e, para os testes Rust, Rust com target wasm. Se o DNS não resolver `robinhood.com`, o demo sobe um proxy local; para `pnpm dev`, rode `node scripts/rpc-proxy.mjs` e exporte `RPC_URL=http://127.0.0.1:8548`.

Roteiro de 3 minutos ao vivo: Fornecedor (enviar, reenviar e ver a recusa) → Operação (gerar link) → confirmar como sacado → Sala de leilão (ataque do teto, agentes dão lance) → Fornecedor (aceitar) → Investidor → Liberar → link de pagamento com R$ 96.000 → Liquidar → Prova pública.

## Limitações conhecidas

- **Fração mínima:** o plano fala em US$ 50; os contratos publicados (`deploy-testnet.mjs`, `deploy.sh`) usam 10 mUSDG (R$ 50 na escala simulada). Os testes de contrato usam 50. É parâmetro de deploy, ainda não corrigido.
- **Operador confiável:** cadastra sacado, calcula o HMAC, registra e, no MVP, custodia a assinatura do sacado. Pode inventar uma duplicata.
- 5% de garantia cobre só a primeira perda. Conluio fornecedor + sacado passa pela trava.
- A interface **não tem autenticação**: assina com as carteiras de teste e só atende `127.0.0.1`. Não publicar em servidor.
- A tela foi revisada no Chrome (desktop e quadro de 390 px, capturas em `docs/screenshots/`); não foi testada em aparelho celular real nem em Safari/Firefox.
- A interface lê todos os eventos e até 60 duplicatas a cada carga: serve para demo, não para escala.
- O preço do agente muda depois de um calote do sacado (histórico). Para reproduzir 93.800 × 94.200, use deploy novo, como o demo faz.
- Captação que falha é final para aquela duplicata; pagamento após a liquidação é tratado fora da cadeia; não há anti-lance de último segundo.
- Duas implementações do motor a manter. Sem auditoria de contrato.

## Para produção

1. Sacado âncora real disposto a confirmar, e agentes dispostos a travar garantia. **Nada disso foi testado com ninguém** e é o maior risco.
2. Registradora de duplicata escritural, cessão, notificação, parecer BCB/CVM, KYC/AML e imposto.
3. Câmbio e hedge com cotação real; comparar o preço final (~3,4% a.m. antes do hedge) com o factoring disponível.
4. Voltar ao Stylus quando a ativação reabrir; auditoria; índice de eventos; autenticação por papel; chave própria do sacado.

Nenhuma inscrição, conta, gasto ou mainnet. Datas e regras do hackathon não foram verificadas.
