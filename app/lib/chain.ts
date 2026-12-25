import "server-only";
import { createPublicClient, createWalletClient, http, keccak256, toHex, parseEventLogs, formatUnits, parseUnits, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { engineAbi as baseAbi, tokenAbi } from "../../scripts/abi.mjs";
import { eventsAbi } from "./events";
import { demo } from "./demo";

/** Câmbio SIMULADO. */
export const BRL_PER_USDG = 5;
export const STATUS = ["—", "Aguardando sacado", "Contestada", "Em leilão", "Captando", "Ativa", "Liquidada", "Captação falhou"];
export const engineAbi = [...(baseAbi as readonly any[]), ...eventsAbi] as any;
export { tokenAbi };

const deployment = JSON.parse(readFileSync(join(/*turbopackIgnore: true*/ process.cwd(), process.env.DEPLOYMENT ?? "deployments/46630.json"), "utf8"));
export const ENGINE = deployment.engine.address as Address;
export const TOKEN = deployment.mockUSDG.address as Address;
export const CHAIN_ID = deployment.chainId as number;
export const EXPLORER = CHAIN_ID === 46630 ? "https://explorer.testnet.chain.robinhood.com" : "";
export const NETWORK = CHAIN_ID === 46630 ? "Robinhood Chain testnet" : "rede local";

const RPC_URL = process.env.RPC_URL ?? "https://rpc.testnet.chain.robinhood.com";
export const chain = { id: CHAIN_ID, name: NETWORK, nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [RPC_URL] } } } as const;
export const pub = createPublicClient({ chain, transport: http(RPC_URL, { batch: true, retryCount: 5 }), pollingInterval: 400 });

// Carteiras de TESTE derivadas de uma chave descartável que fica fora do repositório.
const keyFile = () => process.env.KEY_FILE ?? join(/*turbopackIgnore: true*/ homedir(), ".duplicata-viva/operator.key");
/** Sem a chave de teste (clone novo), a interface só lê a testnet. */
export const soLeitura = () => !existsSync(keyFile());
const root = () => {
  if (soLeitura()) throw new Error("Modo somente leitura: esta máquina não tem a chave de teste. Para escrever, rode pnpm demo (rede local).");
  return readFileSync(keyFile(), "utf8").trim();
};
export const rootAccount = () => privateKeyToAccount(root() as Hex);
export const derive = (role: string) => privateKeyToAccount(keccak256(toHex(`${root()}:${role}`)));
export const actors = () => ({
  operator: rootAccount(),
  supplier: derive("fornecedor"),
  investor1: derive("investidor-1"),
  investor2: derive("investidor-2"),
});

/** Só endereços, para as telas de leitura. */
export function enderecos() {
  if (soLeitura()) {
    const p = demo().publico;
    if (!p) throw new Error("Este deploy não publicou os endereços de leitura.");
    return { supplier: p.fornecedor, investor1: p.investidor1, investor2: p.investidor2 };
  }
  const a = actors();
  return { supplier: a.supplier.address, investor1: a.investor1.address, investor2: a.investor2.address };
}

export async function send(account: ReturnType<typeof derive>, functionName: string, args: unknown[] = [], address: Address = ENGINE, abi: any = engineAbi) {
  const { request } = await pub.simulateContract({ account, address, abi, functionName, args });
  const hash = await createWalletClient({ chain, account, transport: http(RPC_URL) }).writeContract(request as any);
  const r = await pub.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw new Error(`${functionName} reverteu: ${hash}`);
  return hash;
}

export const read = <T = any>(functionName: string, args: unknown[] = []) => pub.readContract({ address: ENGINE, abi: engineAbi, functionName, args } as any) as Promise<T>;

export type Invoice = {
  id: bigint; status: number; supplier: Address; sacado: Address; commitment: Hex;
  face: bigint; due: bigint; minAdvance: bigint; auctionEnd: bigint; fundingEnd: bigint;
  agent: Address; advance: bigint; collateral: bigint; funded: bigint; paid: bigint; pot: bigint;
};

export async function getInvoice(id: bigint): Promise<Invoice> {
  const [i, p] = await Promise.all([read<any[]>("invoice", [id]), read<any[]>("position", [id])]);
  const [status, supplier, sacado, commitment, face, due, minAdvance, auctionEnd, fundingEnd] = i;
  const [agent, advance, collateral, funded, paid, pot] = p;
  return { id, status: Number(status), supplier, sacado, commitment, face, due, minAdvance, auctionEnd, fundingEnd, agent, advance, collateral, funded, paid, pot };
}

export async function allInvoices(limit = 60): Promise<Invoice[]> {
  const count = (await read<any[]>("config"))[6] as bigint;
  const ids: bigint[] = [];
  for (let id = count; id > 0n && ids.length < limit; id--) ids.push(id);
  return Promise.all(ids.map(getInvoice));
}

export type Log = { eventName: string; args: any; hash: Hex; block: bigint };
/** Todos os eventos do motor desde o deploy: é daqui que saem recibos e placar. */
export async function events(id?: bigint): Promise<Log[]> {
  const raw = await pub.getLogs({ address: ENGINE, fromBlock: BigInt(deployment.engine.block ?? 0), toBlock: "latest" });
  const logs = parseEventLogs({ abi: eventsAbi, logs: raw }) as any[];
  return logs
    .filter((l) => id === undefined || l.args.id === id)
    .map((l) => ({ eventName: l.eventName, args: l.args, hash: l.transactionHash, block: l.blockNumber }));
}

// Espelho das regras de contracts/core, só para mostrar a conta aberta.
export const minCollateral = (face: bigint) => (face * 300n) / 10_000n;
export const fee = (face: bigint) => (face * 35n) / 10_000n;
export const countedCollateral = (face: bigint, col: bigint) => (col < face / 10n ? col : face / 10n);
export const score = (face: bigint, adv: bigint, col: bigint) => adv + countedCollateral(face, col) / 2n;
export const entitlement = (face: bigint, adv: bigint) => face - ((face - adv) * 2_000n) / 10_000n;

export const toBrl = (v: bigint) => Number(formatUnits(v, 6)) * BRL_PER_USDG;
export const brl = (v: bigint) => toBrl(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const usdg = (v: bigint) => `${Number(formatUnits(v, 6)).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} mUSDG`;
export const fromBrl = (reais: number) => parseUnits((reais / BRL_PER_USDG).toFixed(6), 6);
export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
export const when = (ts: bigint) => (ts ? new Date(Number(ts) * 1000).toLocaleString("pt-BR") : "—");
/** Prazo econômico vs. custo: taxa mensal equivalente para o fornecedor. */
export const monthlyCost = (face: bigint, net: bigint, days: number) => (Math.pow(toBrl(face) / toBrl(net), 30 / days) - 1) * 100;
