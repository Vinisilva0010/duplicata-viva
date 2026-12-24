import { brl, entitlement, type Invoice } from "./lib/chain";

/** Cascata visível: o que aconteceria (ou aconteceu) com o que o sacado pagou. */
export function Waterfall({ i, paid }: { i: Invoice; paid: bigint }) {
  const short = i.face - paid;
  const cut = short < i.collateral ? short : i.collateral;
  const total = paid + cut;
  const ent = entitlement(i.face, i.advance);
  const inv = total < ent ? total : ent;
  const rows: [string, bigint, string][] = [
    ["Face da duplicata", i.face, ""],
    ["Sacado pagou", paid, ""],
    ["Falta", short, short ? "warn" : ""],
    ["1º corte: garantia do agente", cut, cut ? "bad" : ""],
    ["2º investidores recebem (direito " + brl(ent) + ")", inv, inv < ent ? "bad" : "ok"],
    ["3º resíduo ao agente", total - inv, ""],
    ["Garantia devolvida ao agente", i.collateral - cut, ""],
    ["Perda dos investidores", ent - inv, ent > inv ? "bad" : "ok"],
  ];
  return (
    <table>
      <tbody>{rows.map(([k, v, c]) => <tr key={k}><th>{k}</th><td className={`n ${c}`}>{brl(v)}</td></tr>)}</tbody>
    </table>
  );
}
