---
name: duplicata-viva
description: Construir a Duplicata Viva em loop — validar o desenho antes do código, motor de leilão de duplicatas em Rust/Stylus, agente com session key limitada, interface completa e demo com ataques provados em testnet.
---

# Duplicata Viva

Leia `CLAUDE.md` na raiz e siga a ordem de fases sem pular: validar desenho, verificações oficiais e prova mínima, contratos e testes, agente com limite, interface completa, demo repetível e relatório final.

Regras que não mudam: mecanismo do `docs/plano.md` é fixo; exemplo de R$ 100.000 precisa ser reproduzido com A vencendo B por 96.300 a 95.700 antes das taxas; os ataques de `docs/arquitetura-e-testes.md` precisam passar em teste e no demo; simulado sempre rotulado; somente testnet; nenhum segredo, conta, gasto, mainnet ou inscrição sem o dono; branch `feat/duplicata-viva-mvp`, commit por marco após testes/build, `PROGRESS.md` sempre atual. Termine com `RELATORIO-FINAL.md` separando o que é real em testnet do que é mock.

Crédito e segurança (`docs/seguranca-e-credito.md`): o dono trabalha na Aporia e tem outro hackathon, então não queime o crédito dele — caminho mais curto que prova o mecanismo, leitura e pesquisa mínimas com resultado gravado, sem enxame de subagentes, logs curtos, suíte completa só no fechamento do marco e parada limpa em commit se o limite apertar. O repositório é público: nada de segredo, dado pessoal, documento, CNPJ ou informação de outro trabalho/projeto dele em commit, log ou página de prova; carteira só de testnet descartável; dependência oficial com versão fixada; session key com menor privilégio e expiração.
