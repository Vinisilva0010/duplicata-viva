# 0001 — Validação do desenho (antes do código)

Data: 23/12/2026. Resultado: **nenhum FATAL**. Há correções, aplicadas em `docs/plano.md` e detalhadas em "Regras do contrato" no fim deste arquivo. Taxas de mercado e custo de hedge citados aqui são **premissas não verificadas**, não pesquisa.

## 1. Conta fecha? — CORRIGIR (cascata ambígua)

| Item | Conta | Valor |
|---|---|---|
| Pontuação A | 93.800 + 0,5 × 5.000 | 96.300 (95.950 após a taxa) |
| Pontuação B | 94.200 + 0,5 × 3.000 | 95.700 (95.350 após a taxa) |
| Taxa | 0,35% × 100.000 | 350 |
| Líquido do fornecedor | 93.800 − 350 | 93.450 |
| Desconto total | 100.000 − 93.800 | 6.200 |
| Agente (20% do desconto) | 0,20 × 6.200 | 1.240 (24,8% sobre a garantia em 60 dias, se não houver perda) |
| Investidor, bruto | 100.000 − 1.240 = 98.760 sobre 93.800 | 5,29% em 60 dias, ≈ 2,6% a.m. |
| Custo efetivo do fornecedor | (100.000 / 93.450)^(30/60) − 1 | ≈ 3,4% a.m. |

Factoring no Brasil costuma cobrar na faixa de 2% a 5% a.m. (premissa). 3,4% a.m. é **plausível, não barato**. O projeto não promete preço menor: promete preço disputado e proteção visível.

Furo encontrado: o plano dizia que a garantia é cortada em `face − pago`, mas não dizia como dividir depois. Se o investidor recebesse os 100.000 no calote parcial, ganharia **mais** quando o sacado paga menos (100.000 contra 98.760). Correção: `total = pago + corte`, `corte = min(face − pago, garantia)`; investidores recebem `min(total, direito)`, onde `direito = face − parte do agente` (98.760); o agente fica com o resíduo. No exemplo: pago 96.000, corte 4.000, investidores 98.760, agente recebe 1.240 e 1.000 de garantia de volta (perda líquida 2.760). O investidor nunca ganha mais com calote.

## 2. Quem paga e por quê? — PASSA

- Fornecedor paga 6.200 + 350 e recebe 60 dias antes. Ganha disputa aberta de preço e recibo; perde se factoring ou banco oferecer menos — por isso pode recusar o vencedor.
- Agente arrisca até a garantia e ganha parte do desconto. Faz sentido para quem sabe precificar o sacado melhor que os outros.
- Investidor financia e ganha o desconto menos a parte do agente. Perde tudo o que passar da garantia. Ganha acesso em fração pequena a algo hoje restrito a factoring/FIDC.

## 3. Sacado confirma? — CORRIGIR

Ignorando o link, nada acontece ao sacado. Logo, **sacado âncora cadastrado é pré-requisito**, não canal opcional: só abre leilão para sacado que aderiu (motivo comercial: dar caixa à própria cadeia de fornecedores sem pagar antes e sem alongar prazo na marra). O contrato só aceita registro contra sacado cadastrado pelo operador, com limite de exposição por sacado. Sem adesão de âncoras não há produto (ver item 12).

Para o sacado não lidar com cripto, no MVP a chave do sacado é custodiada pelo servidor e só assina após link assinado, de uso único e com expiração. Isso é confiança na plataforma e fica escrito na tela. Em produção: aceite eletrônico pela registradora ou chave própria do sacado.

## 4. Fraude — CORRIGIR

- "Hash com sal" por registro **quebra a trava**: a mesma duplicata com outro sal gera outro hash. Correção: HMAC com um segredo único da plataforma (fora do repositório).
- O hash cobre só campos de identidade (CNPJ emitente, CNPJ sacado, número da duplicata). Valor e vencimento ficam de fora, senão mudar 1 centavo burla a trava.
- O contrato não tem como saber se o hash foi calculado honestamente. Só o operador registra duplicata; fornecedor não envia hash próprio.
- A trava resolve: reapresentação **dentro da plataforma**. Não resolve: venda fora dela, mercadoria inexistente, conluio fornecedor + sacado. Defesa no MVP: sacado âncora, confirmação, limite por sacado. Em produção: registradora de duplicata escritural, validação da NF-e, KYC.

## 5. Agente garantidor — CORRIGIR (texto) / fechado no contrato

- Sem lastro: o lance só existe se a garantia for transferida ao contrato na mesma transação.
- Retirar antes: não há função de saque; a garantia vencedora sai apenas por liquidação, recusa do fornecedor ou falha de financiamento.
- Ganhar e sumir: não precisa agir depois; o dinheiro já está retido.
- Lance absurdo (adiantar pouco e pôr garantia enorme para vencer a pontuação): garantia conta na pontuação só até 10% da face; fornecedor define adiantamento mínimo e pode recusar.
- Garantia mínima: 3% da face.
- Honestidade: 5% de garantia **não garante o principal**. Cobre a primeira perda até 5.000; o resto é do investidor. A interface diz isso com o número.

## 6. Limite executável — CORRIGIR

A session key restringe: contrato, método `bid`, sacado (argumento), teto de adiantamento, teto de garantia e expiração. Ela não soma exposição; o **teto acumulado por sacado** fica no contrato, definido pelo dono do agente. Nada de limite só na interface.

Nota técnica: em ERC-4337, operação fora da política é recusada na **validação** do EntryPoint. A prova em testnet precisa ser uma transação real enviada ao EntryPoint que reverte (não só a recusa da simulação do bundler). A fase 1 confirma se isso é possível sem conta em serviço externo (auto-bundling com `handleOps`).

## 7. Câmbio — CORRIGIR

Contrato contabiliza tudo em USDG pela taxa travada no fechamento. O sacado paga em real no vencimento; a variação é de um **provedor de hedge**, que no MVP é simulado. Hedge tem custo (premissa: diferencial de juros, da ordem de 1,5% em 60 dias). Não está no exemplo de 93.450. Decisão: o custo sai do retorno do investidor e é mostrado na tela dele como estimativa simulada; em produção precisa de cotação real de parceiro. Quem não aceita esse custo ou o risco residual não deve financiar.

## 8. Regulação e parceiro — PASSA

Fração de recebível vendida a varejo pode ser valor mobiliário. O demo é **protótipo em testnet, sem valor real, sem oferta e sem promessa de rendimento**, dito na tela. Registradora, cessão, notificação, KYC/AML e imposto: "simulado / parceiro futuro".

## 9. Patrocinador insubstituível — CORRIGIR (posicionamento)

Resposta honesta: **nenhum é tecnicamente insubstituível**.

- Robinhood Chain: tirando, o mecanismo é igual. Vale como tese de distribuição, não como necessidade técnica.
- USDG: outra stablecoin regulada funcionaria. Vale como liquidação do ecossistema.
- Stylus: Solidity faria o mesmo. Uso concreto: pontuação e cascata vivem em um crate Rust puro, testado fora da cadeia e compilado dentro do contrato.
- ZeroDev: limites caberiam em contrato próprio; a session key entrega escopo e expiração no nível da conta, sem expor a chave do dono.

O mecanismo não muda para forçar dependência. Material do projeto não pode dizer "só possível com X".

## 10. Concorrente — CORRIGIR

FIDC já tem cota subordinada (primeira perda). Frase verificável: **"em cada duplicata, quem deu o preço é escolhido em leilão aberto, trava antes uma garantia que é cortada primeiro, e qualquer pessoa confere na cadeia o corte e o histórico de acerto dele."**

## 11. Demo prova ou encena? — PASSA com rótulos

| Passo | Real em testnet | Simulado (rotulado) |
|---|---|---|
| Quadro de leilões | estado lido do contrato | histórico semeado |
| Nota e trava | registro e recusa de duplicata | a nota e os CNPJs |
| Confirmação | transação do sacado | identidade do sacado; chave custodiada |
| Lances | transações com garantia e session key | "risco do sacado" usado pelo agente |
| Financiamento e repasse | escrow e transferências | token, se não houver USDG oficial (mock); câmbio |
| Ataques | reverts reais | — |
| Vencimento | liquidação e corte | 60 dias comprimidos em minutos; pagamento em real do sacado |

## 12. Critério de matar — PASSA (registrado)

Matar ou pivotar se: (a) não houver ao menos um sacado âncora disposto a confirmar em conversa real antes de gastar semanas com produção; (b) agentes não aceitarem travar ≥3% pela remuneração; (c) o preço final com hedge e taxa ficar acima do factoring disponível ao fornecedor; (d) produção exigir licença inviável sem parceiro; (e) Stylus não deployar o motor em testnet (nesse caso o motor cai para Solidity e o relatório diz isso).

Nenhum desses é verificável como verdadeiro hoje de forma a impedir o protótipo. (a) e (b) **não foram testados com ninguém** e são o maior risco do projeto.

## Regras do contrato decorrentes

Valores em unidades do token (6 casas no mock). Parâmetros: taxa 35 bps, parte do agente 2000 bps do desconto, peso da garantia 0,5 contada até 10% da face, garantia mínima 3%, fração mínima 50 (ou o saldo que faltar).

1. Operador cadastra sacado (endereço que confirma, limite de exposição) e registra duplicata (compromisso HMAC, fornecedor, face, vencimento, adiantamento mínimo). Compromisso repetido reverte, para sempre.
2. Leilão só abre com confirmação feita pelo endereço do sacado.
3. Leilão inglês por pontuação: lance precisa superar o melhor; o anterior recebe a garantia de volta como saldo a sacar. `adiantamento < face`.
4. Após o prazo, o fornecedor aceita (abre financiamento) ou recusa (garantia volta). Sem lance: expira e pode reabrir.
5. Repasse (adiantamento − taxa ao fornecedor) só com confirmação, leilão aceito e 100% financiado. Financiamento incompleto no prazo: reembolso integral e garantia de volta.
6. Sacado paga (parcial acumulado permitido, nunca acima da face). Liquidação quando pago integral ou após vencimento + carência, pela cascata do item 1. Qualquer um pode chamar.
7. Saques por puxada (`withdraw`), proteção contra reentrância. Pausa do operador bloqueia registro, lance e aporte; **nunca** bloqueia saque, reembolso ou liquidação.

Limitação aceita no MVP: operador é confiável para registrar e cadastrar; sem anti-lance de último segundo.
