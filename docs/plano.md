# Plano — Duplicata Viva (Arbitrum Open House São Paulo)

## Mecanismo

Pré-requisito: sacado âncora cadastrado, que aceita confirmar duplicatas dos próprios fornecedores. Fornecedor vende hoje, recebe em 30–90 dias e precisa do dinheiro agora. Ele registra a duplicata uma única vez; o sacado confirma que deve; agentes de precificação com garantia própria disputam em leilão quanto adiantam; investidores financiam em frações pequenas em USDG; se o sacado não pagar, a garantia do agente vencedor cobre a primeira perda antes do investidor.

O que muda a decisão de dinheiro: confirmação do sacado + trava contra duplicata vendida duas vezes + leilão com agente que perde dinheiro se precificar errado + limite executável do agente + prova pública de cada etapa. Não é "tokenizar recebível" genérico.

## Exemplo que o demo reproduz

- Duplicata de R$ 100.000, vencimento em 60 dias, sacado confirmado.
- Agente A adianta R$ 93.800 e trava R$ 5.000 de garantia. Agente B adianta R$ 94.200 e trava R$ 3.000.
- Pontuação pública: adiantamento + 0,5 × garantia − taxas. A: 96.300. B: 95.700. A vence, mesmo adiantando menos, porque protege mais.
- Taxa da plataforma: 0,35% do face = R$ 350. Fornecedor recebe o equivalente a R$ 93.450 em USDG, pela taxa de referência travada no fechamento, com fonte e horário na prova pública.
- Investidores financiam em frações a partir de US$ 50. No vencimento o sacado paga R$ 100.000; desconto total de R$ 6.200 em 60 dias, do qual o agente vencedor ganha a parte combinada antes (ex.: 20%) e a garantia volta.
- Se o sacado pagar só R$ 96.000, faltam R$ 4.000: a garantia do agente é cortada em R$ 4.000 antes de qualquer perda dos investidores. Cascata: pago + corte é dividido normalmente (investidores até R$ 98.760, o resíduo é do agente), então o investidor nunca ganha mais quando há calote. A garantia cobre só a primeira perda; acima dela o prejuízo é do investidor.
- Câmbio real–USDG: no demo, cotação de hedge simulada e rotulada. O custo de hedge não está no exemplo; sai do retorno do investidor e aparece na tela dele como estimativa simulada. Em produção, parceiro de câmbio/hedge com cotação real.

## Patrocinadores (tese de ecossistema; nenhum é tecnicamente insubstituível)

- Robinhood Chain: lugar reservado entre os primeiros e tese de ativo real acessível ao varejo; fração de US$ 50 de duplicata confirmada é exatamente isso.
- USDG (Paxos): liquidação do adiantamento e garantia do agente em dólar regulado.
- Arbitrum Stylus: motor de leilão e risco em Rust — pontuação, trava de duplicidade, escrow, corte de garantia, cascata.
- ZeroDev session keys: agente só dá lance até um teto, naquele contrato, até tal hora, para aquele sacado; acima disso a transação falha. Guardrail executável.

Datas, prêmios e regras do hackathon precisam ser confirmados na fonte oficial antes de qualquer inscrição. Inscrição só com aprovação do dono.

## Demo de 3 minutos

1. Quadro de leilões vivos já na primeira tela: valor, vencimento, sacado confirmado ou não, melhor lance, garantia travada.
2. Fornecedor envia a nota; sistema gera trava de duplicidade com HMAC dos campos de identidade (segredo da plataforma). Documento e CNPJ fora da cadeia.
3. Sacado confirma por link assinado. Sem confirmação, leilão não abre.
4. Dois agentes dão lance com garantia; pontuação escolhe o vencedor com a conta aberta.
5. Investidor compra fração; escrow fecha; fornecedor recebe em USDG; recibo público.
6. Ataques ao vivo: mesma duplicata de novo recusada; lance acima do limite da session key falha; sacado paga menos e a garantia é cortada na cascata.
7. Prova pública da duplicata e placar do agente: desconto previsto contra resultado real. Histórico semeado rotulado como simulado.

## Distribuição e receita

Quem traz fornecedor: contadores e ERPs que veem a nota e o caixa apertado. Quem destrava: sacado âncora que confirma duplicatas dos próprios fornecedores. Quem financia: varejo em fração pequena e, depois, FIDC/factoring em lote. Receita: percentual sobre valor financiado (0,35% no exemplo); agente ganha parte do desconto e perde garantia se errar. Sem promessa de rendimento. Concorrência real: factoring, FIDC, registradoras e plataformas de recebível tokenizado; a diferença: em cada duplicata, quem deu o preço é escolhido em leilão aberto, trava antes uma garantia cortada primeiro, e qualquer um confere na cadeia o corte e o histórico dele.

## Riscos centrais

Regulação de duplicata escritural, registro, cessão e notificação; produção exige registradora parceira e análise BCB/CVM, KYC/AML e imposto. Confirmação do sacado é o gargalo: sem ela não há produto. Hash não prova que a mercadoria existiu. Câmbio sem hedge transfere risco para alguém e precisa estar na conta.
