# Segurança e orçamento de crédito

Este repositório é público por decisão do dono. Isso é bom para prova e portfólio, e significa que tudo commitado deve ser tratado como público para sempre.

## Crédito do Claude

O dono trabalha na Aporia e tem outro hackathon além deste. O crédito dele não é infinito e este projeto não pode consumir tudo.

- Caminho mais curto que prova o mecanismo; sem enfeite, sem refazer o provado, sem reabrir decisão registrada.
- Ler só o necessário da fase atual; usar `PROGRESS.md` e `docs/verificacoes.md` como memória para não reler nem repesquisar.
- Web só na fase 1, só documentação oficial, resultado gravado com fonte e data.
- Sem enxame de subagentes; no máximo um por vez e só se economizar crédito.
- Logs resumidos, erro relevante apenas, nada de despejar arquivo ou log gigante no contexto.
- Teste direcionado durante o trabalho; suíte completa e build no fechamento do marco.
- Nada de imagem, vídeo ou marketing neste projeto.
- Fechar cada fase em commit limpo com ponto de retomada. Aviso de limite de uso ou contexto apertado: parar limpo e registrar o próximo passo, não queimar o resto.
- Fase consumindo demais: cortar escopo dentro do mecanismo, registrar o corte e seguir. Polimento não vale o crédito do trabalho dele.

## Segurança do repositório público

- Nunca commitar chave privada, seed, token, senha, `.env` real, documento, CNPJ, dado pessoal, nem informação da empresa onde o dono trabalha ou de outro projeto dele.
- `.env.example` só com nomes de variáveis. Segredos e sal do hash vivem fora do repositório, em ambiente local do dono.
- Revisar o diff antes de cada commit procurando segredo e dado pessoal. Se algo vazar, não tentar esconder com novo commit: parar, avisar o dono no `PROGRESS.md` sem copiar o valor e tratar a credencial como comprometida.
- Carteiras apenas de testnet, descartáveis e exclusivas deste projeto. Faucet de testnet apenas; nunca fundo real, nunca carteira pessoal.
- Dependências com nome oficial conferido, versão fixada e lockfile. Sem `curl | sh`, sem script de instalação desconhecido. Auditoria de dependências quando a stack entrar.
- Contratos: controle de acesso mínimo, invariantes do escrow em teste, reentrância e saque indevido testados como ataque, garantia travada até o vencimento, cascata de pagamento testada, pausa de emergência prevista no desenho.
- Session key do agente: menor privilégio, teto por lance e por sacado, contrato/método permitidos, expiração curta, revogação documentada e teste de lance acima do teto falhando em testnet.
- Link do sacado: assinado, uso único, expiração curta, sem dado pessoal em URL. Validação de toda entrada; página pública de prova mostra estado e valores, nunca documento ou identidade.
- Logs sem segredo e sem dado pessoal. Erro para o usuário não expõe detalhe interno.
- GitHub Actions, se entrar: `permissions` mínimas, segredos só os indispensáveis, ações de terceiros fixadas por commit.
- Somente testnet. Qualquer passo para mainnet, dinheiro real, conta externa, gasto ou inscrição exige aprovação explícita do dono antes.
