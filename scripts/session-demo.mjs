// Fase 3: o agente dá lance com session key e TODA tentativa fora do limite
// falha em transação real. Token mUSDG é MOCK; sacado, nota e câmbio simulados.
// Uso: RPC_URL=... KEY_FILE=... ENGINE=0x... TOKEN=0x... node scripts/session-demo.mjs
import { createPublicClient, createWalletClient, http, keccak256, toHex, parseEther, parseUnits, encodeFunctionData, parseAbi } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { engineAbi, tokenAbi } from "./abi.mjs";
import { ownerAccount, grantSession, sessionAccount, sendUserOp } from "../agent/session.mjs";
import { price, AGENTS } from "../agent/price.mjs";

const { RPC_URL, KEY_FILE, ENGINE, TOKEN } = process.env;
assert(RPC_URL && KEY_FILE && ENGINE && TOKEN, "defina RPC_URL, KEY_FILE, ENGINE e TOKEN");
const probe = createPublicClient({ transport: http(RPC_URL) });
const chain = { id: await probe.getChainId(), name: "testnet", nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [RPC_URL] } } };
const pub = createPublicClient({ chain, transport: http(), pollingInterval: 250 });
const root = readFileSync(KEY_FILE, "utf8").trim();
const derive = (role) => privateKeyToAccount(keccak256(toHex(`${root}:${role}`)));
const operator = privateKeyToAccount(root);
const relayer = createWalletClient({ chain, account: operator, transport: http() });
const [supplier, sacado, agentOwner] = ["fornecedor", "sacado", "agente-kernel-dono"].map(derive);
// Sacado novo a cada execução seria outro gás; a chave de sessão é nova sempre.
const sessionKey = privateKeyToAccount(`0x${randomBytes(32).toString("hex")}`);

const brl = (reais) => parseUnits(String(reais / 5), 6);
const now = () => Math.floor(Date.now() / 1000);
async function send(account, address, abi, functionName, args) {
  const hash = await createWalletClient({ chain, account, transport: http() }).writeContract({ address, abi, functionName, args });
  assert.equal((await pub.waitForTransactionReceipt({ hash })).status, "success", functionName);
  return hash;
}

const owner = await ownerAccount(pub, agentOwner);
console.log(`conta do agente (Kernel 3.1): ${owner.address}`);
for (const [to, eth] of [[owner.address, "0.0006"], [sacado.address, "0.00005"]]) {
  if ((await pub.getBalance({ address: to })) >= parseEther(eth) / 2n) continue;
  await pub.waitForTransactionReceipt({ hash: await relayer.sendTransaction({ to, value: parseEther(eth) }) });
}
await send(operator, TOKEN, tokenAbi, "mint", [owner.address, brl(30000)]);
await send(operator, ENGINE, engineAbi, "setSacado", [sacado.address, brl(10_000_000)]);

// Dono: aprova só o orçamento de garantia e define teto acumulado FOLGADO no
// contrato, para que a única barreira nos testes abaixo seja a session key.
const call = (to, abi, functionName, args) => ({ to, value: 0n, data: encodeFunctionData({ abi, functionName, args }) });
const setup = await sendUserOp(pub, relayer, owner, [
  call(TOKEN, tokenAbi, "approve", [ENGINE, brl(30000)]),
  call(ENGINE, engineAbi, "setAgentLimit", [sacado.address, brl(1_000_000)]),
]);
assert(setup.ok, "setup do dono");

async function newInvoice() {
  const commitment = `0x${randomBytes(32).toString("hex")}`;
  await send(operator, ENGINE, engineAbi, "register", [commitment, supplier.address, sacado.address, brl(100000), BigInt(now() + 3600), brl(90000), 600n, 60n]);
  const id = (await pub.readContract({ address: ENGINE, abi: engineAbi, functionName: "config" }))[6];
  await send(sacado, ENGINE, engineAbi, "confirm", [id]);
  return id;
}
const id = await newInvoice();

const caps = { maxAdvance: brl(95000), maxCollateral: brl(5000) };
const grant = { owner: agentOwner, sessionKey, engine: ENGINE, sacado: sacado.address, ...caps };
const agent = await sessionAccount(pub, await grantSession(pub, { ...grant, validUntil: now() + 3600 }), sessionKey);
const bidCall = (advance, collateral, who = sacado.address, invoice = id) => [call(ENGINE, engineAbi, "bid", [invoice, who, advance, collateral])];

const offer = price({ face: brl(100000), termDays: 60n, rating: "A", agent: AGENTS.A, ...caps });
assert(offer, "lance dentro do teto");
const good = await sendUserOp(pub, relayer, agent, bidCall(offer.advance, offer.collateral));
assert(good.ok);
assert.equal((await pub.readContract({ address: ENGINE, abi: engineAbi, functionName: "position", args: [id] }))[0], owner.address);
console.log(`  ACEITO lance dentro do limite (R$ 93.800 + garantia R$ 5.000) — tx ${good.hash}`);

const other = await newInvoice();
async function refused(label, account, calls) {
  const r = await sendUserOp(pub, relayer, account, calls);
  assert(r.rejectedInValidation && r.reason.startsWith("AA2"), `${label}: esperava recusa na validação (${r.reason})`);
  console.log(`  RECUSADO ${label} [${r.reason}] — tx ${r.hash}`);
}
await refused("adiantamento acima do teto (R$ 96.000 > 95.000)", agent, bidCall(brl(96000), brl(5000), sacado.address, other));
await refused("garantia acima do teto (R$ 6.000 > 5.000)", agent, bidCall(brl(93800), brl(6000), sacado.address, other));
await refused("outro sacado", agent, bidCall(brl(93800), brl(5000), supplier.address, other));
await refused("outro método (approve no token)", agent, [call(TOKEN, parseAbi(["function approve(address,uint256) returns (bool)"]), "approve", [sessionKey.address, brl(30000)])]);
const expiredKey = privateKeyToAccount(`0x${randomBytes(32).toString("hex")}`);
const expired = await sessionAccount(pub, await grantSession(pub, { ...grant, sessionKey: expiredKey, validUntil: now() - 60 }), expiredKey);
await refused("session key expirada", expired, bidCall(brl(93800), brl(5000), sacado.address, other));

// Controle: o mesmo lance, dentro do limite, passa. Logo a recusa veio da política.
const control = await sendUserOp(pub, relayer, agent, bidCall(brl(93800), brl(5000), sacado.address, other));
assert(control.ok);
console.log(`  ACEITO controle no mesmo leilão, dentro do limite — tx ${control.hash}`);

// Revogação pelo dono: invalida todas as permissões já concedidas.
const kernelAbi = parseAbi(["function invalidateNonce(uint32 nonce)", "function currentNonce() view returns (uint32)"]);
const nonce = await pub.readContract({ address: owner.address, abi: kernelAbi, functionName: "currentNonce" });
const revoke = await sendUserOp(pub, relayer, owner, [call(owner.address, kernelAbi, "invalidateNonce", [nonce + 1])]);
assert(revoke.ok, "revogação");
console.log(`  revogação pelo dono — tx ${revoke.hash}`);
const third = await newInvoice();
await refused("lance depois da revogação", agent, bidCall(brl(93800), brl(5000), sacado.address, third));
console.log("OK: a session key nunca passou do limite.");
