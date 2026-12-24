import Link from "next/link";
import { notFound } from "next/navigation";
import { brl, ENGINE, events, getInvoice, STATUS, when } from "../../lib/chain";
import { Table, Tx } from "../../ui";

// Pública e sem ações: só estado e valores. Nenhum documento, nome ou número de nota.
export default async function Proof({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id)) notFound();
  const i = await getInvoice(BigInt(id));
  if (!i.status) notFound();
  const log = await events(i.id);
  const detail = (a: any) =>
    Object.entries(a).filter(([k]) => !["id", "commitment", "sacado", "supplier"].includes(k))
      .map(([k, v]) => `${k}: ${typeof v === "bigint" ? (/At$|due/.test(k) ? when(v) : brl(v)) : String(v)}`).join(" · ");
  return (
    <>
      <h1>Prova pública da duplicata #{id}</h1>
      <div className="box">
        <div>Estado: <b>{STATUS[i.status]}</b> · face {brl(i.face)} · adiantamento {brl(i.advance)} · garantia {brl(i.collateral)} · pago {brl(i.paid)}</div>
        <div>Trava (HMAC da identidade): <code style={{ wordBreak: "break-all" }}>{i.commitment}</code></div>
        <div className="mut">Contrato {ENGINE}. O HMAC não prova que a mercadoria existiu.</div>
        {i.advance ? <Link href={`/prova/agente/${i.agent}`}>Placar do agente vencedor →</Link> : null}
      </div>
      <Table head={["Evento", "Dados", "Tx"]}>
        {log.map((l, k) => <tr key={k}><td>{l.eventName}</td><td>{detail(l.args)}</td><td><Tx hash={l.hash} /></td></tr>)}
      </Table>
    </>
  );
}
