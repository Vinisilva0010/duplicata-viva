# Arquitetura, interface e testes obrigatórios

## Stack

- Motor de leilão/risco em Rust via Arbitrum Stylus: trava de duplicidade (hash com sal), confirmação do sacado, leilão e pontuação, escrow, frações, corte de garantia, cascata de pagamento.
- USDG: oficial se existir em testnet verificada; senão mock ERC-20 rotulado como mock na tela, no README e no relatório.
- Rede: testnet Arbitrum e/ou Robinhood Chain conforme disponibilidade oficial verificada na fase 1. Nada em mainnet.
- Agente de precificação com session key ZeroDev: teto por lance, teto por sacado, contrato/método permitidos, expiração. Estratégia explicável por prazo, risco do sacado e histórico.
- Frontend Next.js + TypeScript, denso como terminal financeiro, ligado à testnet. Simulado sempre rotulado "simulado".
- Fora da cadeia: documento da nota, CNPJ e dados pessoais. Na cadeia: hash com sal, estados, valores, horários e provas.

## Interface completa

Início com quadro de leilões vivos e filtros; fornecedor (enviar nota, estado da confirmação, lances, aceitar/recusar, histórico, recibos, visão mobile); sacado (confirmar, contestar, pedir correção por link, sem precisar entender cripto); sala de leilão (lances, garantias, pontuação com conta aberta, relógio); investidor (frações, custo/risco escritos, posição, pagamentos, perda); console do agente (limites da session key, garantia travada, lances, cortes, placar de calibração); prova pública por duplicata e por agente; atraso/disputa com a cascata visível; operação (fila de verificação, sinalizadas, parâmetros); estados vazio, erro, expirado sem lance, sacado não confirmou e garantia insuficiente.

## Ataques que precisam passar em teste e no demo

1. Mesma duplicata enviada de novo é recusada pela trava de duplicidade.
2. Agente tenta lance acima do teto da session key e a transação falha em testnet.
3. Sacado paga menos no vencimento e a garantia do agente é cortada primeiro, na cascata correta.
4. Escrow não libera antes de confirmação do sacado + leilão fechado + financiamento completo.
5. Leilão sem confirmação do sacado nunca abre.
6. Agente não consegue retirar garantia antes do vencimento nem dar lance sem garantia travada.
7. Pontuação do leilão reproduz o exemplo do plano: A vence B com 96.300 contra 95.700 antes das taxas.

## Qualidade

Testes de contrato para os ataques acima, teste do agente provando que nunca passa do teto, build do frontend passando e demo repetível do zero com comando documentado. `scripts/check.sh` deve rodar o que existir de teste/build/lint e falhar se algo falhar; atualize o script conforme a stack real entrar.
