# Tarefas e critério de pronto

- [x] Fase 0 — Validar o desenho: `docs/decisoes/0001-validacao-desenho.md` com veredito por item, correções aplicadas nos docs e commit. Pronto quando não houver FATAL sem correção, ou quando o relatório final explicar o furo fatal com prova.
- [x] Fase 1 — Verificações oficiais e prova mínima: `docs/verificacoes.md` com fonte/URL/data de Stylus, Robinhood Chain testnet, USDG testnet e ZeroDev; contrato Rust mínimo em testnet; session key com teto falhando acima do limite em transação real. Mock rotulado onde não houver oficial.
- [x] Fase 2 — Contratos do mecanismo com testes dos sete ataques de `docs/arquitetura-e-testes.md` passando.
- [x] Fase 3 — Agente de precificação com session key limitada dando lance real em testnet e falhando acima do teto.
- [x] Fase 4 — Interface completa ligada à testnet, todas as telas e estados, simulado rotulado.
- [x] Fase 5 — Demo repetível do zero reproduzindo o exemplo de R$ 100.000 e os ataques; README de como rodar; `RELATORIO-FINAL.md` honesto sobre real, mock e o que falta para produção.

Cada fase fecha com testes/build passando, `PROGRESS.md` atualizado e commit na branch `feat/duplicata-viva-mvp`. Não pule fase: desenho validado antes de código, prova mínima antes de interface bonita.

Observação (24/12/2026): o critério de Stylus em testnet foi substituído pela decisão 0002.
