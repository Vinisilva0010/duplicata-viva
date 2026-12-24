import { brl, short, type Invoice } from "../lib/chain";
import { noteOf } from "../lib/store";
import { Empty, InvLink, Table } from "../ui";

/** Desconto cobrado (o risco que o agente previu) contra a perda que de fato houve. */
export function Board({ invoices, names }: { invoices: Invoice[]; names: Record<string, string> }) {
  if (!invoices.length) return <Empty>Nada liquidado ainda.</Empty>;
  return (
    <Table head={["Duplicata", "Agente", "Desconto previsto", "Falta no pagamento", "Cortado da garantia", "Errou?"]}>
      {invoices.map((i) => {
        const miss = i.face - i.paid;
        return (
          <tr key={String(i.id)}>
            <td><InvLink id={i.id} label={noteOf(i.id).numero} /></td>
            <td>{names[i.agent] ?? short(i.agent)}</td>
            <td className="n">{brl(i.face - i.advance)}</td>
            <td className="n">{brl(miss)}</td>
            <td className="n">{brl(miss < i.collateral ? miss : i.collateral)}</td>
            <td className={miss ? "bad" : "ok"}>{miss ? "sim" : "não"}</td>
          </tr>
        );
      })}
    </Table>
  );
}
