// Publica o mock mUSDG e o porte Solidity do motor. Antes: scripts/forge.sh build
// Uso: RPC_URL=... KEY_FILE=/fora/do/repo node scripts/deploy-testnet.mjs
import { createPublicClient, createWalletClient, http, formatEther, keccak256, toHex } from "viem";
import { ownerAccount } from "../agent/session.mjs";
import { privateKeyToAccount } from "viem/accounts";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { SACADOS, sacadoAccount, demoFile } from "./sacados.mjs";

const { RPC_URL, KEY_FILE, GRACE_SECS = "5" } = process.env;
const probe = createPublicClient({ transport: http(RPC_URL) });
const id = await probe.getChainId();
if (![46630, 421614, 412346, 31337].includes(id)) throw new Error(`chain ${id} não é testnet conhecida`);
const chain = { id, name: "testnet", nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [RPC_URL] } } };
const account = privateKeyToAccount(readFileSync(KEY_FILE, "utf8").trim());
const pub = createPublicClient({ chain, transport: http() });
const wallet = createWalletClient({ chain, account, transport: http() });

async function deploy(name, args = []) {
  const art = JSON.parse(readFileSync(new URL(`../contracts/solidity/out/${name}.sol/${name}.json`, import.meta.url)));
  const hash = await wallet.deployContract({ abi: art.abi, bytecode: art.bytecode.object, args });
  const r = await pub.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw new Error(`deploy ${name} falhou`);
  console.log(`${name} ${r.contractAddress} tx ${hash}`);
  return { address: r.contractAddress, tx: hash, block: Number(r.blockNumber) };
}

const before = await pub.getBalance({ address: account.address });
const token = await deploy("MockUSDG");
const engine = await deploy("Engine", [account.address, token.address, account.address, BigInt(GRACE_SECS), 10_000_000n]);
const out = resolve(process.env.DEPLOY_OUT ?? `deployments/${id}.json`);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(
  out,
  JSON.stringify({ chainId: id, operator: account.address, mockUSDG: token, engine, note: "mUSDG é MOCK; motor é o porte Solidity" }, null, 2) + "\n",
);
// Sacados fictícios já cadastrados; só o endereço público é gravado.
const sacados = SACADOS.map((s) => ({ ...s, address: sacadoAccount(s.slug).address }));
const { engineAbi } = await import("./abi.mjs");
for (const s of sacados) {
  const hash = await wallet.writeContract({ address: engine.address, abi: engineAbi, functionName: "setSacado", args: [s.address, 2_000_000_000_000n] });
  await pub.waitForTransactionReceipt({ hash });
}
// Endereços (só públicos) para a interface conseguir ler numa máquina sem a chave.
const derive = (role) => privateKeyToAccount(keccak256(toHex(`${readFileSync(KEY_FILE, "utf8").trim()}:${role}`)));
const publico = { fornecedor: derive("fornecedor").address, investidor1: derive("investidor-1").address, investidor2: derive("investidor-2").address };
for (const n of ["A", "B"]) publico[n] = (await ownerAccount(pub, derive(`agente-${n.toLowerCase()}-dono`))).address;
writeFileSync(demoFile(out), JSON.stringify({ publico, sacados, notas: {} }, null, 2) + "\n");
console.log(`gasto: ${formatEther(before - (await pub.getBalance({ address: account.address })))} ETH`);
