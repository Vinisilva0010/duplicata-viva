# Validação do desenho — antes de qualquer código

Escreva o resultado em `docs/decisoes/0001-validacao-desenho.md`. Para cada item: veredito PASSA / CORRIGIR / FATAL, evidência ou conta, e correção aplicada nos documentos quando houver. Revisão leve e direta, sem burocracia: o objetivo é não construir em cima de furo, não produzir papel.

1. **Conta fecha?** Refaça o exemplo de R$ 100.000: pontuação, taxa, líquido do fornecedor, ganho do agente, retorno bruto do investidor e custo efetivo mensal para o fornecedor. Compare com factoring tradicional e diga se o preço é plausível ou fantasia.
2. **Quem paga e por quê?** Fornecedor paga o desconto, agente arrisca garantia, investidor financia. Cada um ganha o quê, perde o quê, e por que faria isso aqui em vez do caminho atual?
3. **Sacado confirma?** Por que um sacado confirmaria a dívida num link? O que ele ganha, o que ele arrisca, e o que acontece se ele simplesmente ignorar? Se a resposta for "nada acontece", o desenho precisa de um motivo real ou de um sacado âncora como pré-requisito explícito.
4. **Fraude:** nota falsa, mercadoria que nunca existiu, fornecedor e sacado combinados, mesma duplicata fora da plataforma. O que a trava de duplicidade resolve, o que ela não resolve, e qual é a defesa restante no MVP e em produção?
5. **Agente garantidor:** a garantia cobre primeira perda de verdade ou é enfeite? O agente pode dar lance sem lastro, retirar garantia antes do vencimento, ou precificar para ganhar o leilão e sumir? Feche essas saídas no desenho do contrato.
6. **Limite executável:** a session key limita o quê exatamente, e o que acontece numa tentativa acima do teto? Se o limite for só na interface, está errado.
7. **Câmbio:** recebível em real, liquidação em USDG. Quem carrega a variação entre fechamento e vencimento, onde esse custo aparece e quem aceita esse risco?
8. **Regulação e parceiro:** o que o demo pode mostrar sem fingir ser produto financeiro real? Registradora, cessão, notificação, KYC e imposto ficam rotulados como simulado/parceiro futuro, sem promessa de rendimento.
9. **Patrocinador insubstituível:** tire Robinhood Chain, USDG, Stylus e ZeroDev um por um. Se o mecanismo continua igual sem algum deles, ele está como enfeite e o desenho precisa mudar.
10. **Concorrente:** factoring, FIDC, registradora e recebível tokenizado já existem. Em uma frase verificável, o que aqui muda preço, confiança ou acesso? Se a frase for genérica, corrija o posicionamento.
11. **Demo prova ou encena?** Cada passo do demo de 3 minutos precisa ser transação/teste real de testnet ou estar rotulado como simulado. Liste o que é real e o que é simulado.
12. **Critério de matar:** escreva as condições objetivas que, se verdadeiras, matam ou pivotam o projeto antes de gastar semanas (ex.: sacado sem motivo para confirmar, garantia sem lastro, Stylus inviável para o motor).

Regra de saída: sem item FATAL sem correção, registre a decisão, commite e siga para a fase 1. Com FATAL incorrigível dentro do mecanismo, pare e escreva `RELATORIO-FINAL.md` com o furo provado e a alternativa mais próxima. Não espere o dono para correções que cabem no desenho.
