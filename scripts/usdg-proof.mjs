// Ciclo mínimo com o USDG OFICIAL (Paxos) na Robinhood testnet: face de 1 USDG.
// Precisa de 2 USDG na carteira de teste. Uso:
//   RPC_URL=... KEY_FILE=... node scripts/usdg-proof.mjs          (testnet)
//   FORK=1 RPC_URL=<anvil> KEY_FILE=... node scripts/usdg-proof.mjs  (ensaio em fork)
// Antes: scripts/forge.sh build
import { createPublicClient, createWalletClient, http, keccak256, toHex, pad, encodeAbiParameters, parseSignature, parseAbi, formatUnits } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { readFileSync, writeFileSync } from "node:fs";
import { engineAbi, tokenAbi } from "./abi.mjs";
import { sacadoAccount } from "./sacados.mjs";

const USDG = "0x7E955252E15c84f5768B83c41a71F9eba181802F"; // docs/verificacoes.md
const { RPC_URL, KEY_FILE, FORK } = process.env;
const probe = createPublicClient({ transport: http(RPC_URL) });
const id = await probe.getChainId();
if (FORK ? id !== 31337 : id !== 46630) throw new Error(`chain ${id} inesperada`);
const chain = { id, name: "testnet", nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [RPC_URL] } } };
const pub = createPublicClient({ chain, transport: http(RPC_URL, { retryCount: 8 }), pollingInterval: 400 });
const wallet = (account) => createWalletClient({ chain, account, transport: http(RPC_URL, { retryCount: 8 }) });
const root = readFileSync(KEY_FILE, "utf8").trim();
const derive = (r) => privateKeyToAccount(keccak256(toHex(`${root}:${r}`)));
const operator = privateKeyToAccount(root), supplier = derive("fornecedor"), agent = derive("usdg-agente"), investor = derive("usdg-investidor");
const sacado = sacadoAccount("ancora");
const erc = parseAbi(["function transfer(address,uint256) returns (bool)", "function symbol() view returns (string)", "function decimals() view returns (uint8)"]);
const balance = (a) => pub.readContract({ address: USDG, abi: tokenAbi, functionName: "balanceOf", args: [a] });
const [symbol, decimals] = await Promise.all(["symbol", "decimals"].map((f) => pub.readContract({ address: USDG, abi: erc, functionName: f })));
if (symbol !== "USDG" || decimals !== 6) throw new Error(`token inesperado: ${symbol}/${decimals}`);
const NEED = 2_000_000n;

if (FORK) { // só no fork: acha o slot de saldo do contrato oficial e credita a carteira
  let found = false;
  for (let slot = 0n; slot < 400n && !found; slot++) {
    const key = keccak256(encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [operator.address, slot]));
    const old = await pub.getStorageAt({ address: USDG, slot: key });
    await pub.request({ method: "anvil_setStorageAt", params: [USDG, key, pad(toHex(NEED))] });
    found = (await balance(operator.address)) === NEED;
    if (!found) await pub.request({ method: "anvil_setStorageAt", params: [USDG, key, pad(old ?? "0x0")] });
  }
  if (!found) throw new Error("slot de saldo não encontrado no fork");
}
const have = await balance(operator.address);
if (have < NEED) {
  console.log(`BLOQUEADO: faltam ${formatUnits(NEED - have, 6)} USDG em ${operator.address} (tem ${formatUnits(have, 6)}). Faucet: https://faucet.paxos.com/ (Robinhood Chain testnet)`);
  process.exit(2);
}

const txs = [];
async function tx(passo, account, functionName, args, address, abi = engineAbi) {
  const { request } = await pub.simulateContract({ account, address, abi, functionName, args });
  const hash = await wallet(account).writeContract(request);
  if ((await pub.waitForTransactionReceipt({ hash })).status !== "success") throw new Error(`${passo} reverteu`);
  txs.push({ passo, tx: hash });
  console.log(passo, hash);
}
const gas = (await pub.getGasPrice()) * 2n;
for (const a of [supplier, agent, investor]) {
  if ((await pub.getBalance({ address: a.address })) < 600_000n * gas) await pub.waitForTransactionReceipt({ hash: await wallet(operator).sendTransaction({ to: a.address, value: 1_200_000n * gas }) });
}
const art = JSON.parse(readFileSync(new URL("../contracts/solidity/out/Engine.sol/Engine.json", import.meta.url)));
const dhash = await wallet(operator).deployContract({ abi: art.abi, bytecode: art.bytecode.object, args: [operator.address, USDG, operator.address, 5n, 1_000n] });
const engine = (await pub.waitForTransactionReceipt({ hash: dhash })).contractAddress;
console.log("motor com USDG oficial:", engine);

await tx("separar USDG do agente e do investidor", operator, "transfer", [agent.address, 50_000n], USDG, erc);
await tx("separar USDG do investidor", operator, "transfer", [investor.address, 938_000n], USDG, erc);
await tx("cadastrar sacado", operator, "setSacado", [sacado.address, 10_000_000n], engine);
const now = async () => (await pub.getBlock()).timestamp;
const due = (await now()) + 200n;
await tx("registrar 1 USDG", operator, "register", [keccak256(toHex(`usdg:${Date.now()}`)), supplier.address, sacado.address, 1_000_000n, due, 900_000n, 30n, 120n], engine);
const deadline = (await now()) + 600n;
const sig = parseSignature(await sacado.sign({ hash: await pub.readContract({ address: engine, abi: engineAbi, functionName: "sacadoDigest", args: [1n, true, deadline] }) }));
await tx("sacado assina; plataforma retransmite", operator, "respondBySig", [1n, true, deadline, 27 + sig.yParity, sig.r, sig.s], engine);
await tx("agente aprova USDG", agent, "approve", [engine, 50_000n], USDG, tokenAbi);
await tx("agente define o próprio teto", agent, "setAgentLimit", [sacado.address, 50_000n], engine);
await tx("lance com garantia de 0,05 USDG", agent, "bid", [1n, sacado.address, 938_000n, 50_000n], engine);
const end = (await pub.readContract({ address: engine, abi: engineAbi, functionName: "invoice", args: [1n] }))[7];
while ((await now()) < end) await new Promise((r) => setTimeout(r, 2000));
await tx("fornecedor aceita", supplier, "accept", [1n], engine);
await tx("investidor aprova USDG", investor, "approve", [engine, 938_000n], USDG, tokenAbi);
await tx("investidor financia 0,938 USDG", investor, "fund", [1n, 938_000n], engine);
await tx("repasse ao fornecedor", operator, "release", [1n], engine);
await tx("aprovar pagamento", operator, "approve", [engine, 960_000n], USDG, tokenAbi);
await tx("pagamento parcial 0,96 USDG", operator, "pay", [1n, 960_000n], engine);
while ((await now()) < due + 6n) await new Promise((r) => setTimeout(r, 3000));
await tx("liquidação: corta 0,04 USDG da garantia", operator, "settle", [1n], engine);
await tx("investidor saca", investor, "claim", [1n], engine);
console.log("investidor terminou com", formatUnits(await balance(investor.address), 6), "USDG");
if (!FORK) writeFileSync("docs/prova-usdg.json", JSON.stringify({ chainId: id, token: USDG, motor: engine, deploy: dhash, txs }, null, 2) + "\n");
