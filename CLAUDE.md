# Duplicata Viva — instruções mestras para o Claude Code

Você vai construir este projeto inteiro em loop, sem depender do dono aceitar tela por tela. Ele só volta no fim para ver o resultado. A ideia já está decidida; não escolha outra, não simplifique o mecanismo e não transforme em dashboard genérico.

## Leia nesta ordem antes de qualquer código

1. `docs/plano.md` — mecanismo, exemplo com números, patrocinadores, demo, riscos.
2. `docs/validacao-desenho.md` — como validar o desenho antes de codar.
3. `docs/arquitetura-e-testes.md` — stack, interface obrigatória e ataques que precisam passar.
4. `docs/tarefas.md` — fases e critério de pronto de cada uma.
5. `PROGRESS.md` — estado atual; atualize a cada marco.

A skill do projeto está em `.claude/skills/duplicata-viva/SKILL.md`. Use-a.

## Ordem obrigatória de trabalho

### Fase 0 — Validar o desenho (antes de código)

Como um desenho de sistema sério, mas sem burocracia: ataque o plano por escrito em `docs/decisoes/0001-validacao-desenho.md`, respondendo item a item de `docs/validacao-desenho.md` com veredito PASSA / CORRIGIR / FATAL e a correção aplicada nos documentos quando houver.

- CORRIGIR: corrija o desenho nos docs e siga. Não espere o dono.
- FATAL sem correção possível dentro do mecanismo: pare, escreva `RELATORIO-FINAL.md` explicando o furo com prova e a alternativa mais próxima. Não construa em cima de desenho quebrado.
- Sem furo fatal: registre a decisão, faça commit e siga para a fase 1 sem esperar aprovação.

### Fase 1 — Verificações oficiais e prova mínima

Verifique na documentação oficial: Arbitrum Stylus (Rust), testnet da Robinhood Chain, USDG em testnet e ZeroDev session keys. Registre fonte, URL e data em `docs/verificacoes.md`. Prove o mínimo funcionando: um contrato Rust no Stylus deployado em testnet e uma session key com teto cuja transação acima do limite falha de verdade. Se algo não existir em testnet, use mock claramente rotulado na tela, no README e no relatório. Nunca invente integração oficial.

### Fase 2 — Contratos e testes do mecanismo

Motor de leilão/risco em Rust via Stylus: trava de duplicidade, confirmação do sacado, leilão com pontuação pública, escrow, frações de investidor, corte de garantia e cascata de pagamento. Testes precisam cobrir os cinco ataques de `docs/arquitetura-e-testes.md`. Teste que não passa não é marco fechado: corrija e rode de novo.

### Fase 3 — Agente de precificação com limite executável

Agente que dá lance com session key limitada por valor, sacado, contrato/método e expiração. Estratégia simples e explicável: desconto por prazo, risco do sacado e histórico. Sem caixa-preta. Lance acima do teto falha em transação real de testnet.

### Fase 4 — Interface completa ligada à testnet

Todas as telas de `docs/arquitetura-e-testes.md`, dado vivo da testnet, simulado rotulado "simulado". Nada de hero + caixa + botão como produto.

### Fase 5 — Demo repetível e entrega

Seed/demo que roda do zero com um comando documentado, reproduzindo o exemplo de R$ 100.000 do plano e os três ataques ao vivo. README com como rodar. `RELATORIO-FINAL.md` com: o que funciona de verdade em testnet, o que é mock/simulado, endereços de contrato, resultado dos testes/build, como rodar o demo e o que falta para produção. Só então considere terminado.

## Regras do loop

- Trabalhe na branch `feat/duplicata-viva-mvp`. Nunca commite direto na branch principal, nunca force-push, nunca faça merge.
- Marco pequeno por vez. Ao fechar cada marco: rode testes e build (`scripts/check.sh` ajuda), releia o próprio diff procurando segredo, mock sem rótulo e promessa sem prova, corrija, atualize `PROGRESS.md`, faça commit com mensagem clara e siga para o próximo marco sem esperar aprovação.
- Se houver remote do GitHub, push apenas da branch de trabalho e abra PR em rascunho se a ferramenta existir. Sem remote, commits locais bastam; registre no `PROGRESS.md`.
- Decida detalhes de implementação sozinho e registre a decisão em `docs/decisoes/` quando ela mudar o desenho.
- Falhou teste ou build: investigue a causa, corrija e rode de novo. Não declare pronto o que só está desenhado na interface sem contrato/teste por trás. Não apague trabalho existente nem reescreva histórico.

## Orçamento de crédito — não queime o crédito do dono

O dono tem crédito no Claude, mas ele também trabalha na Aporia e tem outro hackathon. Este projeto não pode consumir tudo. Eficiência é requisito, não detalhe:

- Trabalhe como se o orçamento fosse apertado: caminho mais curto que prova o mecanismo, sem enfeite, sem refazer o que já está provado e sem reabrir decisão registrada.
- Leia só os arquivos necessários para a fase atual. Não releia o repositório inteiro a cada passo; `PROGRESS.md` e `docs/verificacoes.md` existem para você não pesquisar nem reler o que já foi fechado.
- Pesquisa na web só na fase 1, só documentação oficial, e o resultado fica gravado em `docs/verificacoes.md` para nunca repetir a mesma busca.
- Sem enxame de subagentes. No máximo um subagente por vez, só se ele economizar crédito de verdade; na dúvida, faça você mesmo em sequência.
- Saída curta: resuma logs com `tail`, mostre só o erro relevante, não despeje arquivo inteiro nem log gigante no contexto.
- Teste direcionado primeiro; suíte completa e build só no fechamento do marco. Não rode a mesma suíte repetida sem mudança que justifique.
- Nada de gerar imagem, vídeo ou material de marketing. Isso não é este projeto.
- Ao fechar cada fase, deixe commit limpo e ponto de retomada claro no `PROGRESS.md`. Se aparecer aviso de limite de uso ou contexto apertado, pare num commit limpo com o próximo passo escrito, em vez de queimar o resto tentando terminar tudo de uma vez.
- Se uma fase estiver consumindo muito mais que o previsto, simplifique o escopo dentro do mecanismo, registre o corte no `PROGRESS.md` e siga. Não gaste o crédito do trabalho e do outro hackathon para polir detalhe.

## Segurança — este repositório é público

Detalhe completo em `docs/seguranca-e-credito.md`. Resumo que nunca quebra:

- Tudo que for commitado é público para sempre. Nada de chave privada, seed, token, senha, `.env` real, documento, CNPJ, dado pessoal ou informação da empresa onde o dono trabalha e de outro projeto dele.
- `.env.example` só com nome das variáveis, nunca valor. Sal do hash e qualquer segredo vivem fora do repositório.
- Antes de cada commit, revise o diff procurando segredo e dado pessoal. Achou, não commita; remova e registre no `PROGRESS.md` sem copiar o valor.
- Carteira só de testnet, descartável, criada para este projeto. Nunca reutilizar carteira pessoal, nunca pedir fundo real, faucet de testnet apenas.
- Dependência: nome oficial conferido, versão fixada, lockfile commitado, sem script de instalação de origem desconhecida, sem `curl | sh`. Rode auditoria de dependências quando a stack entrar e corrija o que for explorável no caminho do demo.
- Contrato: controle de acesso, invariantes do escrow testadas, proteção contra reentrância e saque indevido, pausa de emergência no desenho, garantia travada até o vencimento e cascata testada com atacante tentando burlar.
- Agente: session key com menor privilégio possível, teto, expiração, revogação documentada e teste de tentativa acima do limite falhando.
- Interface e links do sacado: link assinado, de uso único e com expiração; validação de entrada; nada de dado pessoal em URL, log ou página pública de prova.
- GitHub Actions, se um dia entrar: permissões mínimas, nenhum segredo além do indispensável e nenhuma ação de terceiro sem versão fixada por commit.

## Limites que nunca cruzam sem o dono

- Somente testnet. Nada de mainnet, dinheiro real ou promessa de rendimento.
- Nada de inscrição em hackathon, criar conta em serviço externo ou gastar crédito pago.
- Nunca peça, leia, grave ou commite chave privada, seed, token, senha ou dado pessoal. Documento, CNPJ e dados pessoais nunca vão para a cadeia; só hash com sal e estados.
- Pare e pergunte apenas se: precisar de segredo/conta/gasto/mainnet/inscrição; a documentação oficial contradisser uma premissa central; ou um teste do mecanismo central continuar falhando após tentativas reais de correção registradas no `PROGRESS.md`. Fora isso, termine o trabalho.
