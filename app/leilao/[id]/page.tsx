import Link from "next/link";
import { notFound } from "next/navigation";
import { brl, countedCollateral, events, fee, getInvoice, minCollateral, monthlyCost, score, short, toBrl, usdg, when } from "../../lib/chain";
import { noteOf } from "../../lib/store";
import { agentAddresses, CAPS } from "../../lib/agents";
import { lifecycle, overLimit, runAgents } from "../../lib/actions";
import { Clock, Live } from "../../clock";
import { Empty, Notice, Stamp, Status, Table, Tx } from "../../ui";
import { Waterfall } from "../../waterfall";

export default async function Room({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { id: raw } = await params;
  if (!/^\d{1,12}$/.test(raw)) notFound();
  const i = await getInvoice(BigInt(raw));
  if (!i.status) notFound();
  const note = noteOf(i.id);
  const [log, agents] = await Promise.all([events(i.id), agentAddresses()]);
  const name = (a: string) => (a === agents.A ? "Agente A" : a === agents.B ? "Agente B" : short(a));
  const bids = log.filter((l) => l.eventName === "BidPlaced");
  const now = Date.now() / 1000;
  const open = i.status === 3 && now < Number(i.auctionEnd);
  const Hidden = () => <input type="hidden" name="id" value={raw} />;
  return (
    <>
      <Live />
      <h1>Sala de leilão — {note.numero} · <Status s={i.status} /></h1>
      <Notice q={await searchParams} />
      <p>
        Face {brl(i.face)} · prazo econômico {note.termDays} dias (simulado; vence na cadeia em {when(i.due)}) · risco do sacado {note.rating} (simulado) ·{" "}
        <Link href={`/prova/${raw}`}>prova pública</Link>
        {i.status === 3 ? <> · leilão: <Clock until={Number(i.auctionEnd)} /></> : null}
        {i.status === 4 ? <> · captação: <Clock until={Number(i.fundingEnd)} /></> : null}
      </p>
      {i.status === 1 ? <Empty>O sacado ainda não confirmou. O leilão não abre e nenhum lance é aceito. Link em <Link href="/operacao">Operação</Link>.</Empty> : null}
      {i.status === 2 ? <Empty>O sacado contestou ou pediu correção. Leilão bloqueado.</Empty> : null}
      {i.status === 3 && !open && !i.advance ? <Empty>Leilão expirou sem lance. O fornecedor pode reabrir.</Empty> : null}

      <h2>Lances (garantia mínima {brl(minCollateral(i.face))}; lance sem garantia transferida não existe)</h2>
      {!bids.length ? <Empty>Sem lances.</Empty> : (
        <Table head={["Agente", "Adianta", "Garantia", "Conta da pontuação", "Pontuação", "Menos taxa", "Situação", "Tx"]}>
          {bids.map((l) => {
            const { agent, advance, collateral } = l.args;
            const best = agent === i.agent && advance === i.advance;
            return (
              <tr key={l.hash}>
                <td><Link href={`/prova/agente/${agent}`}>{name(agent)}</Link></td>
                <td className="n">{brl(advance)}</td>
                <td className="n">{brl(collateral)}</td>
                <td>{brl(advance)} + 0,5 × {brl(countedCollateral(i.face, collateral))}</td>
                <td className="n">{brl(score(i.face, advance, collateral))}</td>
                <td className="n">{brl(score(i.face, advance, collateral) - fee(i.face))}</td>
                <td>{best ? <Stamp tone="ok">{i.status === 3 ? "vencendo" : "venceu"}</Stamp> : <Stamp tone="pend">superado</Stamp>}</td>
                <td><Tx hash={l.hash} /></td>
              </tr>
            );
          })}
        </Table>
      )}
      {open ? (
        <div className="box">
          <form action={runAgents} className="inline"><Hidden /><button>Agentes dão lance (session key)</button></form>
          <form action={overLimit} className="inline"><Hidden /><button className="danger">Ataque: lance acima do teto</button></form>
          <div className="mut">Teto da session key: adiantamento {CAPS.maxAdvanceBrl.toLocaleString("pt-BR")}, garantia {CAPS.maxCollateralBrl.toLocaleString("pt-BR")} (R$). O ataque pede garantia de R$ 6.000.</div>
        </div>
      ) : null}

      {i.advance > 0n ? (
        <div className="grid">
          <div>
            <h2>Conta do fornecedor</h2>
            <table><tbody>
              <tr><th>Adiantamento</th><td className="n">{brl(i.advance)}</td></tr>
              <tr><th>Taxa da plataforma 0,35%</th><td className="n">− {brl(fee(i.face))}</td></tr>
              <tr><th>Recebe</th><td className="n ok">{brl(i.advance - fee(i.face))} ({usdg(i.advance - fee(i.face))})</td></tr>
              <tr><th>Custo efetivo</th><td className="n">{monthlyCost(i.face, i.advance - fee(i.face), note.termDays).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}% a.m.</td></tr>
              <tr><th>Primeira perda coberta</th><td className="n">{brl(i.collateral)} ({((toBrl(i.collateral) / toBrl(i.face)) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% da face)</td></tr>
              <tr><th>Captado</th><td className="n">{usdg(i.funded)} de {usdg(i.advance)}</td></tr>
            </tbody></table>
          </div>
          {i.status >= 5 && i.status <= 6 ? (
            <div>
              <h2>{i.status === 6 ? "Cascata executada" : "Cascata se liquidar agora"}</h2>
              <Waterfall i={i} paid={i.paid} />
            </div>
          ) : null}
        </div>
      ) : null}

      <div style={{ marginTop: 10 }}>
        {i.status === 4 ? (
          <>
            <Link href="/investidor">Financiar frações →</Link>{" "}
            <form action={lifecycle} className="inline"><Hidden /><input type="hidden" name="act" value="release" /><button>Liberar repasse</button></form>
            {now >= Number(i.fundingEnd) && i.funded < i.advance ? <form action={lifecycle} className="inline"><Hidden /><input type="hidden" name="act" value="fail" /><button className="alt">Encerrar captação e reembolsar</button></form> : null}
          </>
        ) : null}
        {i.status === 5 ? <form action={lifecycle} className="inline"><Hidden /><input type="hidden" name="act" value="settle" /><button>Liquidar (pago integral ou vencido)</button></form> : null}
      </div>

      <h2>Linha do tempo (eventos da cadeia)</h2>
      <Table head={["Evento", "Bloco", "Tx"]}>
        {log.map((l, k) => <tr key={k}><td>{l.eventName}</td><td className="n">{String(l.block)}</td><td><Tx hash={l.hash} /></td></tr>)}
      </Table>
    </>
  );
}
