// Ciclo do exemplo de R$ 100.000 com os ataques, contra um deploy real.
// Câmbio SIMULADO: 1 mUSDG = R$ 5,00. Token mUSDG é MOCK. Prazo comprimido.
// Uso: RPC_URL=... KEY_FILE=... ENGINE=0x... TOKEN=0x... node scripts/demo.mjs
import { createPublicClient, createWalletClient, http, keccak256, toHex, parseEther, parseUnits, formatUnits, BaseError } from "viem";
import { privateKeyToAccount, generatePrivateKey } from "viem/accounts";
import { readFileSync } from "node:fs";
import { createHmac, randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { engineAbi, tokenAbi } from "./abi.mjs";

const { RPC_URL, KEY_FILE, ENGINE, TOKEN } = process.env;
assert(RPC_URL && KEY_FILE && ENGINE && TOKEN, "defina RPC_URL, KEY_FILE, ENGINE e TOKEN");
const probe = createPublicClient({ transport: http(RPC_URL) });
const chain = { id: await probe.getChainId(), name: "rede", nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [RPC_URL] } } };
const pub = createPublicClient({ chain, transport: http(), pollingInterval: 250 });
const wallet = (account) => createWalletClient({ chain, account, transport: http() });
const operator = privateKeyToAccount(readFileSync(KEY_FILE, "utf8").trim());
// Carteiras descartáveis, só em memória.
const [supplier, sacado, agentA, agentB, investor1, investor2] = Array.from({ length: 6 }, () => privateKeyToAccount(generatePrivateKey()));

const brl = (reais) => parseUnits(String(reais / 5), 6);
const show = (v) => `${formatUnits(v, 6)} mUSDG (R$ ${(Number(formatUnits(v, 6)) * 5).toLocaleString("pt-BR")})`;
const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));

async function send(account, address, abi, functionName, args = []) {
  const { request } = await pub.simulateContract({ account, address, abi, functionName, args });
  const hash = await wallet(account).writeContract(request);
  const receipt = await pub.waitForTransactionReceipt({ hash });
  assert.equal(receipt.status, "success", functionName);
  return hash;
}
const engine = (who, fn, args) => send(who, ENGINE, engineAbi, fn, args);
const token = (who, fn, args) => send(who, TOKEN, tokenAbi, fn, args);
const read = (functionName, args = []) => pub.readContract({ address: ENGINE, abi: engineAbi, functionName, args });

// Ataque: transação REAL (gás fixo, sem pré-simulação) que precisa reverter.
async function mustRevert(label, account, functionName, args, errorName) {
  let got;
  try { await pub.simulateContract({ account, address: ENGINE, abi: engineAbi, functionName, args }); }
  catch (e) { got = e instanceof BaseError ? e.walk((x) => x.data?.errorName)?.data.errorName : undefined; }
  assert.equal(got, errorName, `${label}: erro esperado`);
  const hash = await wallet(account).writeContract({ address: ENGINE, abi: engineAbi, functionName, args, gas: 3_000_000n });
  assert.equal((await pub.waitForTransactionReceipt({ hash })).status, "reverted", label);
  console.log(`  RECUSADO ${label}: ${errorName} — tx ${hash}`);
}
// Os blocos só avançam com transação: minera um antes de depender do relógio.
async function waitUntil(ts) {
  await sleep(Math.max(0, Number(ts) - Date.now() / 1000) + 2);
  await wallet(operator).sendTransaction({ to: operator.address, value: 0n }).then((hash) => pub.waitForTransactionReceipt({ hash }));
}

console.log(`motor ${ENGINE} na chain ${chain.id}`);
for (const a of [supplier, sacado, agentA, agentB, investor1, investor2]) {
  const hash = await wallet(operator).sendTransaction({ to: a.address, value: parseEther(process.env.GAS_PER_ACTOR ?? "0.002") });
  await pub.waitForTransactionReceipt({ hash });
}
for (const [who, reais] of [[agentA, 5000], [agentB, 3000], [investor1, 70000], [investor2, 23800], [sacado, 100000]]) {
  await token(operator, "mint", [who.address, brl(reais)]);
  await token(who, "approve", [ENGINE, brl(reais)]);
}

console.log("1. operador cadastra o sacado âncora e registra a duplicata");
await engine(operator, "setSacado", [sacado.address, brl(1_000_000)]);
// HMAC só dos campos de identidade (dados fictícios; segredo descartável aqui).
const commitment = `0x${createHmac("sha256", process.env.HMAC_SECRET ?? randomBytes(32)).update(`emitente-ficticio|sacado-ficticio|DUP-${Date.now()}`).digest("hex")}`;
const now = () => Math.floor(Date.now() / 1000);
const args = () => [commitment, supplier.address, sacado.address, brl(100000), BigInt(now() + 240), brl(90000), 45n, 60n];
await engine(operator, "register", args());
const id = (await read("config"))[6];

console.log("ataques antes do leilão");
await mustRevert("mesma duplicata de novo", operator, "register", args(), "Duplicate");
await engine(agentA, "setAgentLimit", [sacado.address, brl(5000)]);
await engine(agentB, "setAgentLimit", [sacado.address, brl(3000)]);
await mustRevert("lance sem confirmação do sacado", agentA, "bid", [id, sacado.address, brl(93800), brl(5000)], "WrongState");

console.log("2. sacado confirma; agentes disputam");
await engine(sacado, "confirm", [id]);
await engine(agentB, "bid", [id, sacado.address, brl(94200), brl(3000)]);
console.log("  B: adianta R$ 94.200, garantia R$ 3.000, pontua 95.700");
await engine(agentA, "bid", [id, sacado.address, brl(93800), brl(5000)]);
console.log("  A: adianta R$ 93.800, garantia R$ 5.000, pontua 96.300 e vence");
assert.equal((await read("position", [id]))[0], agentA.address);

console.log("3. fornecedor aceita; investidores financiam");
await waitUntil((await read("invoice", [id]))[7]);
await engine(supplier, "accept", [id]);
await engine(investor1, "fund", [id, brl(70000)]);
await mustRevert("repasse antes de completar o financiamento", operator, "release", [id], "NotFunded");
await engine(investor2, "fund", [id, brl(23800)]);
await engine(operator, "release", [id]);
const got = await pub.readContract({ address: TOKEN, abi: tokenAbi, functionName: "balanceOf", args: [supplier.address] });
assert.equal(got, brl(93450));
console.log(`  fornecedor recebeu ${show(got)}`);

console.log("4. sacado paga só R$ 96.000; vence o prazo (comprimido)");
await assert.rejects(pub.simulateContract({ account: agentA, address: ENGINE, abi: engineAbi, functionName: "withdraw" }));
console.log("  RECUSADO agente não tem o que sacar antes do vencimento (simulação)");
await engine(sacado, "pay", [id, brl(96000)]);
await waitUntil((await read("invoice", [id]))[5] + 6n);
const settleTx = await engine(operator, "settle", [id]);
const pot = (await read("position", [id]))[5];
const agentCredit = await read("creditOf", [agentA.address]);
assert.equal(pot, brl(98760));
assert.equal(agentCredit, brl(2240));
console.log(`  garantia cortada em R$ 4.000; investidores ${show(pot)}; agente A ${show(agentCredit)} — tx ${settleTx}`);
await engine(investor1, "claim", [id]);
await engine(investor2, "claim", [id]);
await engine(agentA, "withdraw", []);
await engine(agentB, "withdraw", []);
console.log("OK: ciclo completo e ataques conferidos.");
