import { notFound } from "next/navigation";
import { isAddress } from "viem";
import { allInvoices, brl, events } from "../../../lib/chain";
import { Board } from "../../../agentes/board";
import { Empty, InvLink, Table, Tx } from "../../../ui";

export default async function AgentProof({ params }: { params: Promise<{ addr: string }> }) {
  const { addr } = await params;
  if (!isAddress(addr)) notFound();
  const me = addr.toLowerCase();
  const [all, log] = await Promise.all([allInvoices(), events()]);
  const settled = log.filter((l) => l.eventName === "Settled" && l.args.agent.toLowerCase() === me);
  const bids = log.filter((l) => l.eventName === "BidPlaced" && l.args.agent.toLowerCase() === me);
  const cut = settled.reduce((s, l) => s + (l.args.collateralCut as bigint), 0n);
  return (
    <>
      <h1>Placar público do agente</h1>
      <p style={{ wordBreak: "break-all" }}>{addr}</p>
      <div className="box">Lances: {bids.length} · liquidadas: {settled.length} · com corte: {settled.filter((l) => l.args.collateralCut > 0n).length} · total cortado: {brl(cut)}</div>
      <h2>Previsto × real</h2>
      <Board invoices={all.filter((i) => i.status === 6 && i.agent.toLowerCase() === me)} names={{}} />
      <h2>Lances</h2>
      {!bids.length ? <Empty>Sem lances.</Empty> : (
        <Table head={["Duplicata", "Adiantou", "Garantia", "Tx"]}>
          {bids.map((l) => <tr key={l.hash}><td><InvLink id={l.args.id} label={`#${l.args.id}`} /></td><td className="n">{brl(l.args.advance)}</td><td className="n">{brl(l.args.collateral)}</td><td><Tx hash={l.hash} /></td></tr>)}
        </Table>
      )}
    </>
  );
}
