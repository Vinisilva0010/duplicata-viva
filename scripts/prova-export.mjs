// Relê na rede cada transação de prova e gera o pacote exportável (sem segredo).
// Uso: [RPC_URL=...] node scripts/prova-export.mjs
import { createPublicClient, http } from "viem";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const RPC = process.env.RPC_URL ?? "https://rpc.testnet.chain.robinhood.com";
const EXPLORER = "https://explorer.testnet.chain.robinhood.com";
const pub = createPublicClient({ transport: http(RPC, { retryCount: 8 }) });
const ler = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url)));
const dep = ler("deployments/46630.json"), semeadas = ler("deployments/46630.prova.json"), sessao = ler("deployments/46630.sessao.json");
if ((await pub.getChainId()) !== dep.chainId) throw new Error("RPC de outra rede");

async function conferir(itens) {
  const out = [];
  for (const p of itens) {
    const r = await pub.getTransactionReceipt({ hash: p.tx });
    // Recusa do contrato-alvo por session key é transação revertida; execução é sucesso.
    const bate = r.status === (p.resultado === "recusada" ? "reverted" : "success");
    out.push({ ...p, statusNaRede: r.status, bloco: Number(r.blockNumber), confere: bate, link: `${EXPLORER}/tx/${p.tx}` });
  }
  return out;
}
const pacote = {
  geradoEm: new Date().toISOString(),
  chainId: dep.chainId,
  contratos: { motor: dep.engine.address, mockUSDG: dep.mockUSDG.address, motorDaMatrizDeSessionKey: sessao.motor },
  provas: await conferir(semeadas.itens),
  sessionKey: await conferir(sessao.itens),
  simulado: ["token mUSDG", "empresas, notas e sacados", "câmbio R$ 5,00 e hedge", "pagamento em real", "nota de risco", "prazo comprimido"],
  falta: ["USDG oficial na testnet (carteira sem saldo)", "Stylus em testnet (ativação pausada)", "preço competitivo", "sacado e agente reais", "registradora e parecer jurídico", "auditoria"],
  reproduzir: ["pnpm install --frozen-lockfile", "pnpm demo            # fork local, sem saldo", "node scripts/prova-export.mjs"],
};
const tabela = (l) => ["| O que foi tentado | Resultado | Detalhe | Transação |", "|---|---|---|---|", ...l.map((p) => `| ${p.titulo} | ${p.resultado}${p.confere ? "" : " (NÃO CONFERE)"} | ${p.detalhe} | [${p.tx.slice(0, 10)}…](${p.link}) |`)].join("\n");
mkdirSync(new URL("../docs/prova/", import.meta.url), { recursive: true });
writeFileSync(new URL("../docs/prova/pacote.json", import.meta.url), JSON.stringify(pacote, null, 2) + "\n");
writeFileSync(
  new URL("../docs/prova/pacote.md", import.meta.url),
  `# Pacote de prova — Robinhood Chain testnet (${pacote.chainId})

Gerado em ${pacote.geradoEm} relendo cada transação na rede. mUSDG é **mock**; motor é o porte Solidity.

- Motor: [${dep.engine.address}](${EXPLORER}/address/${dep.engine.address})
- mUSDG (mock): [${dep.mockUSDG.address}](${EXPLORER}/address/${dep.mockUSDG.address})

## Contrato

${tabela(pacote.provas)}

## Session key (motor ${sessao.motor})

${tabela(pacote.sessionKey)}

## Simulado

${pacote.simulado.map((x) => `- ${x}`).join("\n")}

## Ainda falta

${pacote.falta.map((x) => `- ${x}`).join("\n")}

## Reproduzir

\`\`\`
${pacote.reproduzir.join("\n")}
\`\`\`
`,
);
const todas = [...pacote.provas, ...pacote.sessionKey];
console.log(`${todas.filter((p) => p.confere).length}/${todas.length} transações conferem na rede`);
