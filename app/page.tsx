import Link from "next/link";
import { allInvoices, brl, minCollateral, score, STATUS, when } from "./lib/chain";
import { noteOf } from "./lib/store";
import { Clock, Live } from "./clock";
import { Empty, InvLink, Money, Status, Table } from "./ui";

export default async function Board({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  const { estado } = await searchParams;
  const all = await allInvoices();
  const list = estado ? all.filter((i) => i.status === Number(estado)) : all;
  return (
    <>
      <Live />
      <h1>Quadro de leilões</h1>
      <p>
        <Link href="/">todas ({all.length})</Link>
        {STATUS.slice(1).map((s, k) => <span key={s}> · <Link href={`/?estado=${k + 1}`}>{s} ({all.filter((i) => i.status === k + 1).length})</Link></span>)}
      </p>
      {!list.length ? <Empty>Nenhuma duplicata neste filtro. Envie uma em <Link href="/fornecedor">Fornecedor</Link>.</Empty> : (
        <Table head={["Duplicata", "Face", "Vencimento", "Sacado confirmou", "Melhor adiantamento", "Garantia travada", "Pontuação", "Estado", "Relógio"]}>
          {list.map((i) => {
            const bid = i.advance > 0n;
            return (
              <tr key={String(i.id)}>
                <td><InvLink id={i.id} label={noteOf(i.id).numero} /></td>
                <Money v={i.face} />
                <td>{when(i.due)}</td>
                <td>{i.status === 1 ? <span className="warn">aguardando</span> : i.status === 2 ? <span className="bad">contestou</span> : <span className="ok">sim</span>}</td>
                <Money v={i.advance} />
                <td className="n" title={`mínimo ${brl(minCollateral(i.face))}`}>{bid ? brl(i.collateral) : "—"}</td>
                <Money v={bid ? score(i.face, i.advance, i.collateral) : 0n} />
                <td><Status s={i.status} />{i.status === 3 && !bid && Number(i.auctionEnd) * 1000 < Date.now() ? <span className="bad"> · expirou sem lance</span> : null}</td>
                <td>{i.status === 3 ? <Clock until={Number(i.auctionEnd)} /> : i.status === 4 ? <Clock until={Number(i.fundingEnd)} /> : "—"}</td>
              </tr>
            );
          })}
        </Table>
      )}
    </>
  );
}

