import Link from "next/link";
import { countedCollateral, events, getInvoice, score, type Invoice } from "./lib/chain";
import { agentAddresses } from "./lib/agents";
import { noteOf } from "./lib/store";
import { Stamp } from "./ui";
import { reais, Waterfall } from "./waterfall";

type Offer = { name: "A" | "B"; advance: bigint; collateral: bigint };
const U = 1_000_000n;
// Só aparece se a cadeia ainda não tiver um leilão com os dois agentes.
const EXAMPLE = { id: 0n, status: 0, face: 20_000n * U, advance: 18_760n * U, collateral: 1_000n * U, paid: 19_200n * U } as Invoice;

async function pick(): Promise<{ i: Invoice; offers: Offer[] }> {
  const [log, agents] = await Promise.all([events(), agentAddresses()]);
  const byId = new Map<bigint, Map<string, Offer>>();
  for (const l of log) {
    if (l.eventName !== "BidPlaced") continue;
    const name = l.args.agent === agents.A ? "A" : l.args.agent === agents.B ? "B" : null;
    if (!name) continue;
    const m = byId.get(l.args.id) ?? new Map();
    byId.set(l.args.id, m.set(name, { name, advance: l.args.advance, collateral: l.args.collateral }));
  }
  const cut = new Set(log.filter((l) => l.eventName === "Settled" && l.args.collateralCut > 0n).map((l) => l.args.id));
  const both = [...byId].filter(([, m]) => m.size === 2).map(([id]) => id).reverse();
  // Só a duplicata canônica de R$ 100.000 explica o mecanismo aqui em cima.
  const full = await Promise.all(both.map(getInvoice));
  const canon = full.filter((x) => x.face === 20_000n * U).map((x) => x.id);
  const id = canon.find((x) => cut.has(x)) ?? canon[0];
  if (id === undefined)
    return { i: EXAMPLE, offers: [{ name: "A", advance: 18_760n * U, collateral: 1_000n * U }, { name: "B", advance: 18_840n * U, collateral: 600n * U }] };
  return { i: await getInvoice(id), offers: ["A", "B"].map((n) => byId.get(id)!.get(n)!) };
}

/** O mecanismo em uma olhada, com um leilão de verdade lido da cadeia. */
export async function Featured() {
  const { i, offers } = await pick();
  const s = i.status;
  const real = i.id > 0n;
  const scores = offers.map((o) => score(i.face, o.advance, o.collateral));
  const win = scores[0] >= scores[1] ? 0 : 1;
  const settledShort = s === 6 && i.paid < i.face;
  const steps: [string, string, "ok" | "bad" | "pend" | ""][] = [
    ["Fornecedor", "registrada", "ok"],
    ["Sacado", "confirmou", "ok"],
    ["Leilão", `agente ${offers[win].name} venceu`, "ok"],
    ["Investidor", !real || s >= 5 && s <= 6 ? "financiou" : s === 7 ? "não fechou" : "aguardando", !real || s === 5 || s === 6 ? "ok" : s === 7 ? "bad" : "pend"],
    ["Liquidação", !real ? "exemplo" : settledShort ? "garantia cortada" : s === 6 ? "paga" : "no vencimento", settledShort ? "bad" : s === 6 ? "ok" : "pend"],
  ];
  const title = real ? noteOf(i.id).numero : "exemplo do plano";
  return (
    <>
      <div className="cab">
        <h1>Duplicata confirmada. Agentes disputam travando garantia.<br />Se o sacado paga menos, ela perde antes do investidor.</h1>
        {real ? <Link href={`/prova/${i.id}`}>conferir na cadeia: {title} →</Link> : <Stamp tone="pend">exemplo do plano, ainda sem leilão na cadeia</Stamp>}
      </div>
      <ol className="jornada">
        {steps.map(([who, what, tone]) => <li key={who}><strong>{who}</strong><Stamp tone={tone}>{what}</Stamp></li>)}
      </ol>
      <div className="duo">
        <section className="titulo" data-guia="duplicata">
          <div className="cab"><b>Leilão · face {reais(i.face)}</b><span className="mut">pontos = adianta + ½ garantia · <Link href="/custo">quanto custa</Link></span></div>
          <div className="ab" data-guia="agentes">
            {offers.map((o, k) => (
              <div key={o.name} className={k === win ? "venceu" : ""}>
                <div className="cab"><b>Agente {o.name}</b>{k === win ? <Stamp tone="ok">vence</Stamp> : <Stamp tone="pend">perde</Stamp>}</div>
                <span className={`big ${k === win ? "ok" : "mut"}`}>{reais(scores[k]).replace("R$", "").trim()}</span>
                <dl {...(k === win ? { "data-guia": "garantia" } : {})}>
                  <dt>adianta</dt><dd>{reais(o.advance)}</dd>
                  <dt>garantia</dt><dd>{reais(o.collateral)}</dd>
                  <dt>+ ½</dt><dd>{reais(countedCollateral(i.face, o.collateral) / 2n)}</dd>
                </dl>
              </div>
            ))}
          </div>
        </section>
        <section className="titulo" data-guia="cascata">
          <div className="cab">
            <b>Cascata do calote</b>
            {settledShort ? <Stamp tone="bad">executada</Stamp> : <Stamp tone="pend">simulação: pagando 96%</Stamp>}
          </div>
          <Waterfall i={i} paid={settledShort ? i.paid : (i.face * 96n) / 100n} />
        </section>
      </div>
    </>
  );
}
