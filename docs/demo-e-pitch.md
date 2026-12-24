# Demo de 90 segundos e pitch

## Antes de entrar

```
pnpm dev      # http://127.0.0.1:3000, lendo a testnet já semeada
```

Use uma janela anônima (o guia abre sozinho só na primeira visita). Plano B sem internet estável: `pnpm demo` (cadeia local, leva uns 8 minutos para preparar; rodar antes, nunca ao vivo).

## Caminho do juiz em 5 cliques

1. **Ver como funciona** (ou já aberto): o quadro.
2. **Próximo, Próximo**: A contra B.
3. **Próximo ×3**: investidor e cascata do calote.
4. **Próximo**: prova pública. **Concluir**.
5. Na prova, clicar em **qualquer transação "recusado"**: o explorer mostra a reversão.

## Roteiro falado (90 s)

| Tempo | Tela | Fala |
|---|---|---|
| 0–12 s | Início | "Uma fabricante de embalagens vende R$ 100.000 a uma rede de supermercados, para receber em 60 dias. Ela precisa do dinheiro hoje." |
| 12–25 s | Guia, passo 1 | "Só abre leilão se o sacado assinar, com a chave dele, que deve." |
| 25–40 s | Passo 3 | "Quem dá preço trava garantia. A adianta menos que B, mas trava mais, e vence: 96.300 contra 95.700." |
| 40–55 s | Passos 4 a 6 | "O sacado paga só 96 mil. A garantia do agente perde 4 mil antes de o investidor perder, e ele recebe 98.760." |
| 55–70 s | Prova | "Nada disso é slide: duplicata repetida, lance sem sacado, chave acima do teto. Cada recusa é uma transação na testnet." |
| 70–80 s | Custo | "Hoje sai a 3,45% ao mês. A média do Banco Central é 1,41%. Não competimos em preço ainda, e a tela mostra o que teria de cair." |
| 80–90 s | Início | "Peço uma apresentação a um sacado âncora e a um operador de FIDC para testar se a assinatura dele baixa o desconto." |

## Pitch curto

- **Problema:** o fornecedor PME vende a prazo e paga caro para receber antes, porque quem financia não sabe se a dívida existe nem quem responde se o preço estiver errado.
- **Usuário:** o dono de uma fabricante de embalagens que fornece a uma rede de supermercados (perfil hipotético, ainda não entrevistado).
- **Decisão de dinheiro agora:** receber R$ 93.450 hoje ou esperar 60 dias pelos R$ 100.000.
- **Mecanismo:** sacado assina; agentes disputam somando adiantamento e metade da garantia; quem vence perde primeiro.
- **Concorrentes:** Monkey, Líber e Antecipa Fácil já fazem leilão reverso. A diferença a testar é primeira perda, limite da chave imposto pela cadeia e prova pública.
- **O que falta para produção:** registradora e cessão, parecer BCB/CVM, KYC, câmbio ou stablecoin de real, auditoria, e um preço que feche.
- **Pedido:** 2 conversas apresentadas (um sacado âncora, um operador de FIDC ou factoring).

## Perguntas difíceis

| Pergunta | Resposta honesta |
|---|---|
| "Por que blockchain?" | A garantia e o teto do agente são executados sem confiar na plataforma, e qualquer um confere. O cadastro e o HMAC ainda dependem do operador. |
| "É Stylus?" | A referência é Rust/Stylus e roda em Nitro local. A ativação está pausada nas testnets (há transação mostrando); a testnet usa um porte Solidity. |
| "É USDG?" | Não. É mock. O ciclo com o USDG oficial roda em fork; falta saldo de faucet. |
| "Quem já usa?" | Ninguém. |
