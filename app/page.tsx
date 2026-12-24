import Link from "next/link";
import { allInvoices, brl, minCollateral, STATUS, when } from "./lib/chain";
import { noteOf } from "./lib/store";
import { Clock, Live } from "./clock";
import { Featured } from "./featured";
import { Empty, InvLink, Money, Stamp, Status, Table } from "./ui";

export default async function Board({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  const { estado } = await searchParams;
  const all = await allInvoices();
  const now = Date.now() / 1000;
  // Vivos primeiro: leilão e captação no prazo.
  const alive = (i: (typeof all)[number]) => (i.status === 3 && now < Number(i.auctionEnd)) || (i.status === 4 && now < Number(i.fundingEnd));
  const list = (estado ? all.filter((i) => i.status === Number(estado)) : [...all]).sort((a, b) => Number(alive(b)) - Number(alive(a)));
  return (
    <>
      <Live />
      <Featured />
      <div data-guia="quadro">
      <h2>Quadro de leilões vivos · {all.filter(alive).length} agora</h2>
      {!all.some(alive) ? <p className="mut">Nenhum leilão aberto neste momento; abaixo, os já encerrados. <Link href="/fornecedor">Abrir um →</Link></p> : null}
      <div className="filtros">
        <Link href="/" aria-current={!estado}>todas {all.length}</Link>
        {STATUS.slice(1).map((s, k) => {
          const n = all.filter((i) => i.status === k + 1).length;
          return n ? <Link key={s} href={`/?estado=${k + 1}`} aria-current={estado === String(k + 1)}>{s} {n}</Link> : null;
        })}
      </div>
      {!list.length ? <Empty>Nenhuma duplicata neste filtro. Envie uma em <Link href="/fornecedor">Fornecedor</Link>.</Empty> : (
        <Table head={["Duplicata", "Valor", "Vencimento", "Sacado", "Melhor lance", "Garantia travada", "Estado", "Relógio"]}>
          {list.map((i) => {
            const bid = i.advance > 0n;
            return (
              <tr key={String(i.id)}>
                <td><InvLink id={i.id} label={noteOf(i.id).numero} /></td>
                <Money v={i.face} />
                <td className="num">{when(i.due)}</td>
                <td>{i.status === 1 ? <Stamp tone="pend">não confirmou</Stamp> : i.status === 2 ? <Stamp tone="bad">contestou</Stamp> : <Stamp tone="ok">confirmou</Stamp>}</td>
                <Money v={i.advance} />
                <td className="n" title={`mínimo ${brl(minCollateral(i.face))}`}>{bid ? brl(i.collateral) : "—"}</td>
                <td>{i.status === 3 && now >= Number(i.auctionEnd) ? <Stamp tone={bid ? "" : "bad"}>{bid ? "leilão encerrado" : "expirou sem lance"}</Stamp> : <Status s={i.status} />}</td>
                <td>{i.status === 3 ? <Clock until={Number(i.auctionEnd)} /> : i.status === 4 ? <Clock until={Number(i.fundingEnd)} /> : <span className="mut">—</span>}</td>
              </tr>
            );
          })}
        </Table>
      )}
      </div>
    </>
  );
}
