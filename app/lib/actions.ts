"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { BaseError, isAddress, parseSignature } from "viem";
import { actors, derive, send, read, getInvoice, fromBrl, brl, ENGINE, TOKEN, tokenAbi, pub } from "./chain";
import { commitment, flag, load, noteOf, update } from "./store";
import { burn, makeLink, readLink, restore } from "./link";
import { agentBid } from "./agents";
import { demo } from "./demo";

const ERRORS: Record<string, string> = {
  Duplicate: "Duplicata recusada: esta nota já foi registrada (trava de duplicidade).",
  WrongState: "A duplicata não está no estado que permite esta ação.",
  NotFunded: "Repasse recusado: o financiamento ainda não está completo.",
  TooEarly: "Ainda é cedo para esta ação.", TooLate: "O prazo desta ação já passou.",
  BadAmount: "Valor inválido (acima do que falta ou abaixo da fração mínima).",
  BadParams: "Termos inválidos.", Paused: "Plataforma em pausa de emergência.", Nothing: "Não há nada a fazer aqui.",
  BadSignature: "Assinatura recusada: não é a chave deste sacado, ou a duplicata mudou depois de assinada.",
  SacadoLimit: "O limite de exposição deste sacado seria ultrapassado.", NotAllowed: "Sem permissão.",
};

function explain(e: unknown): string {
  if (e instanceof BaseError) {
    const name = (e.walk((x: any) => x.data?.errorName) as any)?.data.errorName;
    return name ? (ERRORS[name] ?? name) : e.shortMessage;
  }
  return e instanceof Error ? e.message : "Erro inesperado.";
}

async function run(back: string, fn: () => Promise<string>) {
  let q: string;
  try {
    q = `ok=${encodeURIComponent(await fn())}`;
  } catch (e) {
    q = `erro=${encodeURIComponent(explain(e))}`;
  }
  revalidatePath("/", "layout");
  redirect(`${back}${back.includes("?") ? "&" : "?"}${q}`);
}

const str = (f: FormData, k: string, max = 60) => String(f.get(k) ?? "").trim().slice(0, max);
const idOf = (f: FormData) => {
  const v = str(f, "id", 12);
  if (!/^\d+$/.test(v)) throw new Error("Duplicata inválida.");
  return BigInt(v);
};
const money = (f: FormData, k: string) => {
  const n = Number(str(f, k, 20));
  if (!Number.isFinite(n) || n <= 0 || n > 4_000_000) throw new Error("Valor inválido.");
  return n;
};

async function ensureFunds(who: ReturnType<typeof derive>, amount: bigint) {
  const { operator } = actors();
  const need = 1_000_000n * (await pub.getGasPrice()) * 2n;
  if ((await pub.getBalance({ address: who.address })) < need) {
    const { createWalletClient, http } = await import("viem");
    const { chain } = await import("./chain");
    const hash = await createWalletClient({ chain, account: operator, transport: http(chain.rpcUrls.default.http[0]) })
      .sendTransaction({ to: who.address, value: need * 3n } as any);
    await pub.waitForTransactionReceipt({ hash });
  }
  if (amount === 0n) return;
  const bal = (await pub.readContract({ address: TOKEN, abi: tokenAbi, functionName: "balanceOf", args: [who.address] } as any)) as bigint;
  if (bal < amount) await send(operator, "mint", [who.address, amount - bal], TOKEN, tokenAbi);
  await send(who, "approve", [ENGINE, amount], TOKEN, tokenAbi);
}

export async function submitInvoice(f: FormData) {
  await run("/fornecedor", async () => {
    const emitente = str(f, "emitente", 20), sacadoDoc = str(f, "sacadoDoc", 20), numero = str(f, "numero", 30);
    if (emitente.replace(/\D/g, "").length !== 14 || sacadoDoc.replace(/\D/g, "").length !== 14) throw new Error("Documento precisa de 14 dígitos (use fictícios).");
    if (!numero) throw new Error("Informe o número da duplicata.");
    const face = money(f, "face"), minimo = money(f, "minimo");
    const termDays = Math.min(180, Math.max(1, Math.round(Number(str(f, "prazo", 4)) || 60)));
    const auction = Math.min(3600, Math.max(30, Math.round(Number(str(f, "leilao", 5)) || 90)));
    const { operator, supplier } = actors();
    const outra = str(f, "carteira", 42);
    const address = outra || str(f, "sacado", 42) || (demo().sacados[0]?.address ?? "");
    if (!isAddress(address) || address.toLowerCase() === supplier.address.toLowerCase()) throw new Error("Carteira do sacado inválida.");
    const cadastro = demo().sacados.find((x) => x.address.toLowerCase() === address.toLowerCase());
    await ensureFunds(supplier, 0n);
    const [limit] = await read<bigint[]>("sacadoInfo", [address]);
    if (limit === 0n) await send(operator, "setSacado", [address, fromBrl(10_000_000)]);
    const due = BigInt(Math.floor(Date.now() / 1000) + auction + 240 + 60); // vencimento comprimido em minutos
    try {
      await send(operator, "register", [commitment(emitente, sacadoDoc, numero), supplier.address, address, fromBrl(face), due, fromBrl(minimo), BigInt(auction), 240n]);
    } catch (e) {
      if (explain(e).startsWith("Duplicata recusada")) flag(`Tentativa de reenvio da duplicata ${numero.slice(0, 30)} recusada.`);
      throw e;
    }
    const id = (await read<any[]>("config"))[6] as bigint;
    update((s) => void (s.notes[String(id)] = { numero, sacadoNome: cadastro?.nome ?? "Sacado com carteira própria", setor: cadastro?.setor, rating: cadastro?.rating ?? "B", termDays, fornecedor: "Embalagens Boa Safra (fictícia)" }));
    return `Duplicata registrada (#${id}). Falta a confirmação do sacado.`;
  });
}

export async function newLink(f: FormData) {
  let link = "";
  try {
    link = makeLink(idOf(f), str(f, "purpose") === "pay" ? "pay" : "confirm");
  } catch (e) {
    redirect(`/operacao?erro=${encodeURIComponent(explain(e))}`);
  }
  redirect(`/operacao?link=${encodeURIComponent(link)}`);
}

export async function sacadoAction(f: FormData) {
  const token = str(f, "token", 600);
  await run("/s/feito", async () => {
    const link = readLink(token);
    const id = BigInt(link.id);
    const act = str(f, "act", 12);
    const { operator } = actors();
    let msg: string;
    burn(link.n);
    try {
    if (link.purpose === "confirm" && ["confirm", "contest", "correct"].includes(act)) {
      // A assinatura vem da carteira do sacado; aqui só é retransmitida.
      const raw = str(f, "assinatura", 140);
      if (!/^0x[0-9a-fA-F]{130}$/.test(raw)) throw new Error("Falta a assinatura do sacado.");
      const sig = parseSignature(raw as `0x${string}`);
      const confirmed = act === "confirm";
      await send(operator, "respondBySig", [id, confirmed, BigInt(Math.floor(link.exp / 1000)), 27 + sig.yParity, sig.r, sig.s]);
      if (confirmed) msg = "Dívida confirmada com a assinatura do sacado. O leilão está aberto.";
      else {
        const why = act === "correct" ? `Correção pedida: ${str(f, "motivo", 200) || "sem detalhe"}` : "Dívida contestada";
        update((s) => void (s.corrections[link.id] = why));
        flag(`Duplicata #${id}: ${why}`);
        msg = "Registrado. O leilão não abre.";
      }
    } else if (link.purpose === "pay" && act === "pay") {
      const amount = fromBrl(money(f, "valor"));
      await ensureFunds(operator, amount); // liquidação em token mock simulando o banco
      await send(operator, "pay", [id, amount]);
      msg = `Pagamento de ${brl(amount)} registrado (real e câmbio simulados).`;
    } else throw new Error("Este link não permite essa ação.");
    } catch (e) {
      restore(link.n);
      throw e;
    }
    return msg;
  });
}

export async function supplierAction(f: FormData) {
  const act = str(f, "act", 8);
  await run("/fornecedor", async () => {
    if (!["accept", "refuse", "reopen"].includes(act)) throw new Error("Ação inválida.");
    await send(actors().supplier, act, [idOf(f)]);
    return { accept: "Lance aceito. Captação aberta.", refuse: "Lance recusado; garantia devolvida ao agente.", reopen: "Leilão reaberto." }[act as "accept"];
  });
}

export async function runAgents(f: FormData) {
  const id = str(f, "id", 12);
  await run(`/leilao/${id}`, async () => {
    const out = [await agentBid("B", idOf(f)), await agentBid("A", idOf(f))];
    return out.join(" | ");
  });
}

/** Ataque ao vivo: a session key tenta passar do teto de garantia. */
export async function overLimit(f: FormData) {
  const id = str(f, "id", 12);
  await run(`/leilao/${id}`, async () => {
    const inv = await getInvoice(idOf(f));
    return agentBid("A", inv.id, { advance: fromBrl(93_800), collateral: fromBrl(6_000) }, true);
  });
}

export async function investorAction(f: FormData) {
  const act = str(f, "act", 8);
  const who = str(f, "who") === "2" ? "investor2" : "investor1";
  await run(`/investidor?quem=${who === "investor2" ? 2 : 1}`, async () => {
    const id = idOf(f);
    const account = actors()[who];
    if (act === "fund") {
      const usd = money(f, "valor");
      const amount = BigInt(Math.round(usd * 1e6));
      await ensureFunds(account, amount);
      await send(account, "fund", [id, amount]);
      return `Aporte de ${usd} mUSDG registrado.`;
    }
    if (act === "claim") {
      await send(account, "claim", [id]);
      return "Valor retirado.";
    }
    throw new Error("Ação inválida.");
  });
}

export async function lifecycle(f: FormData) {
  const act = str(f, "act", 8);
  const id = str(f, "id", 12);
  await run(`/leilao/${id}`, async () => {
    if (!["release", "settle", "fail"].includes(act)) throw new Error("Ação inválida.");
    await send(actors().operator, act, [idOf(f)]);
    return { release: "Repasse feito ao fornecedor.", settle: "Liquidação executada.", fail: "Captação encerrada; reembolsos liberados." }[act as "release"];
  });
}

export async function setPause(f: FormData) {
  await run("/operacao", async () => {
    const paused = str(f, "paused") === "1";
    await send(actors().operator, "setPaused", [paused]);
    return paused ? "Pausa de emergência ligada." : "Pausa desligada.";
  });
}

export async function amendInvoice(f: FormData) {
  await run("/operacao", async () => {
    const id = idOf(f);
    const inv = await getInvoice(id);
    await send(actors().operator, "amend", [id, fromBrl(money(f, "face")), BigInt(Math.floor(Date.now() / 1000) + 1800), inv.minAdvance]);
    update((s) => void delete s.corrections[String(id)]);
    return `Duplicata ${noteOf(id).numero} corrigida; envie novo link ao sacado.`;
  });
}
