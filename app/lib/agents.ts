import "server-only";
// Os dois agentes: conta Kernel própria, dono separado e session key limitada.
import { createWalletClient, encodeFunctionData, http, keccak256, toHex, BaseError } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { ownerAccount, grantSession, sessionAccount, sendUserOp } from "../../agent/session.mjs";
import { price, AGENTS } from "../../agent/price.mjs";
import { actors, chain, derive, engineAbi, tokenAbi, pub, read, send, fromBrl, ENGINE, TOKEN, getInvoice, events, soLeitura } from "./chain";
import { demo } from "./demo";
import { noteOf } from "./store";

export const CAPS = { maxAdvanceBrl: 95_000, maxCollateralBrl: 5_000 };
export const NAMES = ["B", "A"] as const; // B lança primeiro; A supera
const owner = (n: string) => derive(`agente-${n.toLowerCase()}-dono`);
const sessionKey = (n: string) => privateKeyToAccount(keccak256(toHex(`${owner(n).address}:sessao`)));
const relayer = () => createWalletClient({ chain, account: actors().operator, transport: http(chain.rpcUrls.default.http[0]) });
const call = (to: string, abi: any, functionName: string, args: unknown[]) => ({ to, value: 0n, data: encodeFunctionData({ abi, functionName, args }) });

export async function agentAddresses() {
  const publico = soLeitura() ? demo().publico : undefined;
  if (publico) return { A: publico.A, B: publico.B };
  return Object.fromEntries(await Promise.all(NAMES.map(async (n) => [n, (await ownerAccount(pub, owner(n))).address as `0x${string}`]))) as Record<"A" | "B", `0x${string}`>;
}

/** Dono prepara a conta: gás, saldo mock, aprovação do orçamento e teto por sacado. */
export async function prepare(n: "A" | "B", sacado: `0x${string}`) {
  const account = await ownerAccount(pub, owner(n));
  const { operator } = actors();
  // O EntryPoint exige prefund do gás máximo da operação (3,1 M de gás).
  const need = 3_100_000n * (await pub.getGasPrice()) * 2n;
  const have = await pub.getBalance({ address: account.address });
  if (have < need * 2n) {
    await pub.waitForTransactionReceipt({ hash: await relayer().sendTransaction({ to: account.address, value: need * 4n - have } as any) });
  }
  const balance = (await pub.readContract({ address: TOKEN, abi: tokenAbi, functionName: "balanceOf", args: [account.address] } as any)) as bigint;
  if (balance < fromBrl(20_000)) await send(operator, "mint", [account.address, fromBrl(100_000)], TOKEN, tokenAbi);
  const [limit, locked] = await read<bigint[]>("agentInfo", [account.address, sacado]);
  const allowance = balance > fromBrl(20_000) ? balance : fromBrl(100_000);
  if (limit - locked < fromBrl(CAPS.maxCollateralBrl)) {
    const r = await sendUserOp(pub, relayer(), account, [
      call(TOKEN, tokenAbi, "approve", [ENGINE, allowance]),
      call(ENGINE, engineAbi, "setAgentLimit", [sacado, locked + fromBrl(20_000)]),
    ]);
    if (!r.ok) throw new Error(`preparo do agente ${n} falhou [${r.reason}] validação=${r.rejectedInValidation} ${r.hash}`);
  }
  return account.address as `0x${string}`;
}

async function session(n: "A" | "B", sacado: `0x${string}`) {
  const key = sessionKey(n);
  const approval = await grantSession(pub, {
    owner: owner(n), sessionKey: key, engine: ENGINE, sacado,
    maxAdvance: fromBrl(CAPS.maxAdvanceBrl), maxCollateral: fromBrl(CAPS.maxCollateralBrl),
    validUntil: Math.floor(Date.now() / 86_400_000 + 2) * 86_400, // estável no dia, expira em até 48h
  });
  return sessionAccount(pub, approval, key);
}

/** Calotes anteriores DESTE sacado, em pontos-base: entra no preço. */
export async function shortfallBps(sacado: string): Promise<bigint> {
  const log = await events();
  const dele = new Set(log.filter((l) => l.eventName === "Registered" && l.args.sacado === sacado).map((l) => l.args.id));
  const settled = log.filter((l) => l.eventName === "Settled" && dele.has(l.args.id));
  const cut = settled.filter((l) => l.args.collateralCut > 0n).length;
  return settled.length ? BigInt(Math.round((cut * 10_000) / settled.length)) : 0n;
}

export async function quote(n: "A" | "B", id: bigint, applyHistory: boolean) {
  const inv = await getInvoice(id);
  const note = noteOf(id);
  return price({
    face: inv.face, termDays: BigInt(note.termDays), rating: note.rating, agent: AGENTS[n],
    shortfallBps: applyHistory ? await shortfallBps(inv.sacado) : 0n,
    maxAdvance: fromBrl(CAPS.maxAdvanceBrl), maxCollateral: fromBrl(CAPS.maxCollateralBrl),
  });
}

/** Envia um lance pela session key. Devolve o que aconteceu, em texto. */
export async function agentBid(n: "A" | "B", id: bigint, offer?: { advance: bigint; collateral: bigint }, force = false): Promise<string> {
  const { sacado } = await getInvoice(id);
  await prepare(n, sacado);
  const bid = offer ?? (await quote(n, id, true));
  if (!bid) return `Agente ${n} ficou de fora: a proposta passaria do teto ou o sacado está sem nota de risco.`;
  const args = [id, sacado, bid.advance, bid.collateral];
  if (!force) {
    try {
      await pub.simulateContract({ account: await agentAddresses().then((a) => a[n]), address: ENGINE, abi: engineAbi, functionName: "bid", args });
    } catch (e) {
      const name = e instanceof BaseError ? (e.walk((x: any) => x.data?.errorName) as any)?.data.errorName : undefined;
      return name === "NotBetter" ? `Agente ${n}: pontuação não supera o melhor lance.` : `Agente ${n}: lance recusado pelo contrato (${name ?? "erro"}).`;
    }
  }
  const r = await sendUserOp(pub, relayer(), await session(n, sacado), [call(ENGINE, engineAbi, "bid", args)]);
  if (r.ok) return `Agente ${n} deu lance. tx ${r.hash}`;
  return r.rejectedInValidation
    ? `BLOQUEADO pela session key do agente ${n} [${r.reason}] — transação revertida ${r.hash}`
    : `Lance do agente ${n} recusado pelo contrato. tx ${r.hash}`;
}
