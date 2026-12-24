import Link from "next/link";
import { notFound } from "next/navigation";
import { brl, ENGINE, events, getInvoice, short, when } from "../../lib/chain";
import { Stamp, Status, Table, Tx } from "../../ui";
import { reais, Waterfall } from "../../waterfall";

// Pública e sem ações: só estado e valores. Nenhum documento, nome ou número de nota.
export default async function Proof({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id)) notFound();
  const i = await getInvoice(BigInt(id));
  if (!i.status) notFound();
  const log = await events(i.id);
  const eventos: Record<string, string> = {
    Registered: "Registrada", Amended: "Corrigida", Contested: "Contestada", AuctionOpened: "Sacado confirmou; leilão aberto", BidPlaced: "Lance com garantia",
    Accepted: "Fornecedor aceitou", BidReleased: "Garantia devolvida", Funded: "Aporte", Released: "Repasse ao fornecedor", Paid: "Sacado pagou",
    Settled: "Liquidada", FundingFailed: "Captação falhou", Claimed: "Investidor retirou",
  };
  const campos: Record<string, string> = {
    face: "face", due: "vence", endsAt: "leilão até", agent: "agente", advance: "adianta", collateral: "garantia", score: "pontuação",
    fundingEndsAt: "captação até", investor: "investidor", amount: "valor", total: "acumulado", toSupplier: "ao fornecedor", fee: "taxa",
    paid: "pago", collateralCut: "garantia cortada", toInvestors: "aos investidores", agentFee: "ao agente",
  };
  const detail = (a: any) =>
    Object.entries(a).filter(([k]) => !["id", "commitment", "sacado", "supplier"].includes(k))
      .map(([k, v]) => `${campos[k] ?? k}: ${typeof v === "bigint" ? (/At$|due/.test(k) ? when(v) : brl(v)) : short(String(v))}`).join(" · ");
  return (
    <>
      <h1>Prova pública da duplicata #{id}</h1>
      <div className="titulo">
        <div className="cab"><b>Duplicata #{id}</b><Status s={i.status} /></div>
        <div className="campos">
          <div><span>Face</span><b>{reais(i.face)}</b></div>
          <div><span>Adiantamento</span><b>{i.advance ? reais(i.advance) : "—"}</b></div>
          <div><span>Garantia</span><b>{i.collateral ? reais(i.collateral) : "—"}</b></div>
          <div><span>Pago pelo sacado</span><b>{reais(i.paid)}</b></div>
        </div>
        <p style={{ marginTop: 10 }}>Trava (HMAC da identidade): <code>{i.commitment}</code></p>
        <div className="mut">Contrato <code>{ENGINE}</code>. O HMAC não prova que a mercadoria existiu.</div>
        {i.advance ? <Link href={`/prova/agente/${i.agent}`}>Placar do agente vencedor →</Link> : null}
      </div>
      {i.status === 6 ? <div className="titulo"><div className="cab"><b>Cascata executada</b>{i.paid < i.face ? <Stamp tone="bad">garantia cortada</Stamp> : <Stamp tone="ok">paga</Stamp>}</div><Waterfall i={i} paid={i.paid} /></div> : null}
      <h2>Registro na cadeia</h2>
      <Table head={["Evento", "Dados", "Tx"]}>
        {log.map((l, k) => <tr key={k}><td>{eventos[l.eventName] ?? l.eventName}</td><td><span>{detail(l.args)}</span></td><td><Tx hash={l.hash} /></td></tr>)}
      </Table>
    </>
  );
}
