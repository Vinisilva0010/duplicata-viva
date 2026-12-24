// Semeia um motor NOVO com dados de demonstração variados (empresas fictícias) e
// grava as transações que provam as recusas. Uso:
//   RPC_URL=... KEY_FILE=... DEPLOYMENT=deployments/46630.json node scripts/seed.mjs
import { createPublicClient, createWalletClient, http, keccak256, toHex, encodeFunctionData, parseUnits, parseSignature, BaseError } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { createHmac, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { engineAbi, tokenAbi } from "./abi.mjs";
import { sacadoAccount, demoFile } from "./sacados.mjs";
import { ownerAccount, grantSession, sessionAccount, sendUserOp } from "../agent/session.mjs";
import { price, AGENTS } from "../agent/price.mjs";

const { RPC_URL, KEY_FILE, DEPLOYMENT } = process.env;
if (!RPC_URL || !KEY_FILE || !DEPLOYMENT) throw new Error("defina RPC_URL, KEY_FILE e DEPLOYMENT");
const dep = JSON.parse(readFileSync(DEPLOYMENT, "utf8"));
const demo = JSON.parse(readFileSync(demoFile(DEPLOYMENT), "utf8"));
const ENGINE = dep.engine.address, TOKEN = dep.mockUSDG.address;
const chain = { id: dep.chainId, name: "testnet", nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [RPC_URL] } } };
const pub = createPublicClient({ chain, transport: http(RPC_URL, { retryCount: 8, retryDelay: 800 }), pollingInterval: 400 });
const root = readFileSync(KEY_FILE, "utf8").trim();
const derive = (role) => privateKeyToAccount(keccak256(toHex(`${root}:${role}`)));
const operator = privateKeyToAccount(root);
const supplier = derive("fornecedor"), inv1 = derive("investidor-1"), inv2 = derive("investidor-2");
const wallet = (account) => createWalletClient({ chain, account, transport: http(RPC_URL, { retryCount: 8, retryDelay: 800 }) });
const relayer = wallet(operator);
const U = (brl) => parseUnits((brl / 5).toFixed(6), 6); // câmbio SIMULADO: R$ 5 = 1 mUSDG

const read = (functionName, args = [], address = ENGINE, abi = engineAbi) => pub.readContract({ address, abi, functionName, args });
if ((await read("config"))[6] !== 0n) throw new Error("motor já tem duplicatas: publique um novo (seed é determinístico)");

async function tx(account, functionName, args = [], address = ENGINE, abi = engineAbi) {
  const { request } = await pub.simulateContract({ account, address, abi, functionName, args });
  const hash = await wallet(account).writeContract(request);
  const r = await pub.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw new Error(`${functionName} reverteu ${hash}`);
  return hash;
}
const provas = [];
const prova = (chave, titulo, hash, resultado, detalhe) => provas.push({ chave, titulo, tx: hash, resultado, detalhe });
/** Envia de propósito uma chamada que o contrato tem de recusar. */
async function recusa(chave, titulo, account, functionName, args) {
  let motivo = "";
  try {
    await pub.simulateContract({ account, address: ENGINE, abi: engineAbi, functionName, args });
  } catch (e) {
    motivo = (e instanceof BaseError && e.walk((x) => x.data?.errorName)?.data.errorName) || e.shortMessage;
  }
  if (!motivo) throw new Error(`${chave}: o contrato ACEITOU o que deveria recusar`);
  const hash = await wallet(account).writeContract({ address: ENGINE, abi: engineAbi, functionName, args, gas: 600_000n });
  const r = await pub.waitForTransactionReceipt({ hash });
  if (r.status !== "reverted") throw new Error(`${chave}: transação não reverteu`);
  prova(chave, titulo, hash, "recusada", motivo);
}
const chainNow = async () => (await pub.getBlock()).timestamp;
const until = async (t) => { while ((await chainNow()) < t) await new Promise((r) => setTimeout(r, 2000)); };

// ---- carteiras ----
const gas = (await pub.getGasPrice()) * 2n;
async function fundGas(address, units) {
  const need = units * gas;
  if ((await pub.getBalance({ address })) < need) await pub.waitForTransactionReceipt({ hash: await relayer.sendTransaction({ to: address, value: need * 2n }) });
}
for (const a of [supplier, inv1, inv2]) await fundGas(a.address, 2_000_000n);
for (const a of [inv1, inv2, operator]) await tx(operator, "mint", [a.address, U(1_000_000)], TOKEN, tokenAbi);
for (const a of [inv1, inv2, operator]) await tx(a, "approve", [ENGINE, U(1_000_000)], TOKEN, tokenAbi);

// ---- agentes: conta própria, lance só pela session key ----
const agents = {};
const ready = new Set();
const call = (to, abi, functionName, args) => ({ to, value: 0n, data: encodeFunctionData({ abi, functionName, args }) });
async function agent(n, sacado) {
  const owner = derive(`agente-${n.toLowerCase()}-dono`);
  agents[n] ??= await ownerAccount(pub, owner);
  const account = agents[n];
  if (!ready.has(n + sacado)) {
    await fundGas(account.address, 6_200_000n);
    if (!ready.has(n)) {
      await tx(operator, "mint", [account.address, U(500_000)], TOKEN, tokenAbi);
      ready.add(n);
    }
    const r = await sendUserOp(pub, relayer, account, [
      call(TOKEN, tokenAbi, "approve", [ENGINE, U(500_000)]),
      call(ENGINE, engineAbi, "setAgentLimit", [sacado, U(100_000)]),
    ]);
    if (!r.ok) throw new Error(`preparo ${n}: ${r.reason}`);
    ready.add(n + sacado);
  }
  const key = privateKeyToAccount(keccak256(toHex(`${owner.address}:sessao`)));
  const approval = await grantSession(pub, {
    owner, sessionKey: key, engine: ENGINE, sacado, maxAdvance: U(95_000), maxCollateral: U(5_000),
    validUntil: Math.floor(Date.now() / 86_400_000 + 2) * 86_400,
  });
  return { account, session: await sessionAccount(pub, approval, key) };
}
async function bid(n, d, offer) {
  const sacado = d.sacado.address;
  const o = offer ?? price({ face: d.face, termDays: BigInt(d.dias), rating: d.sacado.rating, agent: AGENTS[n], maxAdvance: U(95_000), maxCollateral: U(5_000) });
  if (!o) throw new Error(`agente ${n} sem preço para #${d.id}`);
  const a = await agent(n, sacado);
  const args = [d.id, sacado, o.advance, o.collateral];
  if (!offer) {
    try {
      await pub.simulateContract({ account: a.account.address, address: ENGINE, abi: engineAbi, functionName: "bid", args });
    } catch (e) {
      console.log(`  #${d.id}: agente ${n} não supera o lance atual`);
      return null;
    }
  }
  await fundGas(a.account.address, 6_200_000n);
  const r = await sendUserOp(pub, relayer, a.session, [call(ENGINE, engineAbi, "bid", args)]);
  if (!offer && !r.ok) throw new Error(`lance ${n} em #${d.id}: ${r.reason}`);
  return r;
}

// ---- cadastro ----
const keyFile = join(homedir(), ".duplicata-viva/commitment.key");
if (!existsSync(keyFile)) { mkdirSync(join(homedir(), ".duplicata-viva"), { recursive: true, mode: 0o700 }); writeFileSync(keyFile, randomBytes(32).toString("hex"), { mode: 0o600 }); }
const hmacKey = Buffer.from(readFileSync(keyFile, "utf8").trim(), "hex");
const commitment = (slug, numero) => `0x${createHmac("sha256", hmacKey).update(`11111111000111|${slug}|${numero}`).digest("hex")}`;

async function nota({ slug, numero, valor, dias, leilao, janela = 120, vence, minimo = 0.8 }) {
  const sacado = demo.sacados.find((s) => s.slug === slug);
  const due = (await chainNow()) + BigInt(vence ?? dias * 86_400);
  const args = [commitment(slug, numero), supplier.address, sacado.address, U(valor), due, U(Math.round(valor * minimo)), BigInt(leilao), BigInt(janela)];
  await tx(operator, "register", args);
  const id = (await read("config"))[6];
  demo.notas[String(id)] = { numero, sacadoNome: sacado.nome, setor: sacado.setor, rating: sacado.rating, termDays: dias, fornecedor: "Embalagens Boa Safra (fictícia)" };
  writeFileSync(demoFile(DEPLOYMENT), JSON.stringify(demo, null, 2) + "\n");
  return { id, sacado, slug, face: U(valor), dias, due, args };
}
async function confirma(d, chave) {
  const i = await read("invoice", [d.id]);
  const nonce = await read("sacadoNonce", [d.id]);
  const validade = (await chainNow()) + 900n;
  const msg = {
    domain: { name: "Duplicata Viva", version: "1", chainId: dep.chainId, verifyingContract: ENGINE },
    types: { Resposta: [
      { name: "id", type: "uint256" }, { name: "commitment", type: "bytes32" }, { name: "fornecedor", type: "address" },
      { name: "face", type: "uint256" }, { name: "vencimento", type: "uint256" }, { name: "minimo", type: "uint256" },
      { name: "confirma", type: "bool" }, { name: "nonce", type: "uint256" }, { name: "validade", type: "uint256" },
    ] },
    primaryType: "Resposta",
    message: { id: d.id, commitment: i[3], fornecedor: i[1], face: i[4], vencimento: i[5], minimo: i[6], confirma: true, nonce, validade },
  };
  const send = async (account) => {
    const s = parseSignature(await account.signTypedData(msg));
    return [d.id, true, validade, 27 + s.yParity, s.r, s.s];
  };
  if (chave === "recusar-forjada") return recusa("assinatura", "Assinatura de quem não é o sacado", operator, "respondBySig", await send(sacadoAccount("autopecas")));
  const hash = await tx(operator, "respondBySig", await send(sacadoAccount(d.slug)));
  if (chave) prova(chave, "Sacado assina com a própria chave; a plataforma só retransmite", hash, "sucesso", `duplicata #${d.id}`);
}
const posicao = async (d) => (await read("position", [d.id]))[1];
async function financia(d, fracao = 100) {
  const adv = await posicao(d);
  const parte = (adv * 3n) / 4n;
  if (fracao < 100) return tx(inv1, "fund", [d.id, (adv * BigInt(fracao)) / 100n]);
  await tx(inv1, "fund", [d.id, parte]);
  await tx(inv2, "fund", [d.id, adv - parte]);
}

console.log("canônica: R$ 100.000");
const c = await nota({ slug: "ancora", numero: "NF 000871/1", valor: 100_000, dias: 60, leilao: 90, janela: 180, vence: 315, minimo: 0.9 });
await recusa("duplicidade", "Mesma duplicata registrada de novo", operator, "register", c.args);
await confirma(c, "assinatura-ok");
const teto = await bid("A", c, { advance: U(93_800), collateral: U(6_000) });
if (!teto.rejectedInValidation) throw new Error("session key deixou passar acima do teto");
prova("session-teto", "Session key: garantia de R$ 6.000 acima do teto de R$ 5.000", teto.hash, "recusada", teto.reason);
prova("lance-b", "Agente B dá lance pela session key", (await bid("B", c)).hash, "sucesso", "adianta R$ 94.200, garantia R$ 3.000");
prova("lance-a", "Agente A supera com mais garantia", (await bid("A", c)).hash, "sucesso", "adianta R$ 93.800, garantia R$ 5.000");

console.log("captando, ativa e paga (leilões curtos)");
const cap = await nota({ slug: "agro", numero: "NF 002210/3", valor: 64_000, dias: 60, leilao: 60, janela: 2_500_000, vence: 60 * 86_400 });
const ativa = await nota({ slug: "autopecas", numero: "NF 015408/2", valor: 36_800, dias: 50, leilao: 60, janela: 600 });
const paga = await nota({ slug: "clinica", numero: "NF 000392/1", valor: 54_300, dias: 30, leilao: 60, janela: 600 });
for (const d of [cap, ativa, paga]) { await confirma(d); await bid("B", d); await bid("A", d); }

console.log("leilões abertos por dias");
for (const [slug, numero, valor, dias, leilaoDias, quem] of [
  ["autopecas", "NF 015622/1", 47_250, 45, 14, ["B", "A"]],
  ["clinica", "NF 000417/1", 18_400, 35, 9, ["B"]],
  ["obra", "NF 007731/4", 72_900, 75, 21, ["A"]],
  ["agro", "NF 002305/1", 89_600, 90, 12, []],
]) {
  const d = await nota({ slug, numero, valor, dias, leilao: leilaoDias * 86_400, vence: Math.max(dias, leilaoDias + 1) * 86_400 });
  await confirma(d);
  for (const n of quem) await bid(n, d);
}

console.log("aguardando, contestada e expirada");
const espera = await nota({ slug: "textil", numero: "NF 000188/2", valor: 27_900, dias: 40, leilao: 7 * 86_400 });
await recusa("sem-confirmacao", "Lance sem o sacado ter confirmado", operator, "bid", [espera.id, espera.sacado.address, U(25_000), U(1_395)]);
await confirma(espera, "recusar-forjada");
const contestada = await nota({ slug: "textil", numero: "NF 000191/1", valor: 12_750, dias: 45, leilao: 86_400 });
await tx(operator, "setSacado", [sacadoAccount("textil").address, U(10_000_000)]);
await fundGas(sacadoAccount("textil").address, 200_000n);
await tx(sacadoAccount("textil"), "contest", [contestada.id]);
const expirada = await nota({ slug: "obra", numero: "NF 007650/2", valor: 31_500, dias: 40, leilao: 30 });
await confirma(expirada);

console.log("aceites, aportes e liquidações");
await until((await read("invoice", [c.id]))[7]);
await tx(supplier, "accept", [c.id]);
await tx(inv1, "fund", [c.id, U(70_000)]);
await recusa("repasse-cedo", "Repasse antes de o financiamento completar", operator, "release", [c.id]);
await tx(inv2, "fund", [c.id, (await posicao(c)) - U(70_000)]);
await tx(operator, "release", [c.id]);
await tx(operator, "pay", [c.id, U(96_000)]);
for (const d of [cap, ativa, paga]) { await until((await read("invoice", [d.id]))[7]); await tx(supplier, "accept", [d.id]); }
await financia(cap, 40);
for (const d of [ativa, paga]) { await financia(d); await tx(operator, "release", [d.id]); }
await tx(operator, "pay", [paga.id, paga.face]);
await tx(operator, "settle", [paga.id]);
await until(c.due + (await read("config"))[3] + 1n);
const liq = await tx(operator, "settle", [c.id]);
prova("corte", "Sacado paga R$ 96.000: corta R$ 4.000 da garantia; investidores recebem R$ 98.760", liq, "sucesso", `duplicata #${c.id}`);
await tx(inv1, "claim", [c.id]);
await tx(inv2, "claim", [c.id]);

writeFileSync(
  DEPLOYMENT.replace(/\.json$/, ".prova.json"),
  JSON.stringify({ chainId: dep.chainId, motor: ENGINE, mockUSDG: TOKEN, geradoEm: new Date().toISOString(), itens: provas }, null, 2) + "\n",
);
console.log(`semeado: ${(await read("config"))[6]} duplicatas, ${provas.length} provas`);
