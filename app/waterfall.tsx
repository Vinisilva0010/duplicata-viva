import { brl, entitlement, type Invoice } from "./lib/chain";

/** "R$ 96.000" sem centavos quando o valor é redondo. */
export const reais = (v: bigint) => brl(v).replace(/,00$/, "");

/** Cascata desenhada: o que o sacado pagou, o corte da garantia e quem recebe. */
export function Waterfall({ i, paid }: { i: Invoice; paid: bigint }) {
  const miss = i.face - paid;
  const cut = miss < i.collateral ? miss : i.collateral;
  const total = paid + cut;
  const ent = entitlement(i.face, i.advance);
  const inv = total < ent ? total : ent;
  const w = (v: bigint) => ({ width: `${Number((v * 100_000n) / i.face) / 1000}%` });
  const Bar = ({ label, value, parts }: { label: string; value: string; parts: [bigint, string][] }) => (
    <div className="barra">
      <div><span>{label}</span><b>{value}</b></div>
      <div className="trilho">{parts.map(([v, c], k) => <i key={k} className={c} style={w(v)} />)}</div>
    </div>
  );
  return (
    <div>
      <div className="conta">
        <div><span>Sacado pagou</span><b>{reais(paid)}</b></div>
        <div className={cut ? "bad" : ""}><span>Garantia cortada</span><b>{reais(cut)}</b></div>
        <div className={inv < ent ? "bad" : "ok"}><span>Investidores recebem</span><b>{reais(inv)}</b></div>
      </div>
      <Bar label="Pago pelo sacado (hachura = o que faltou)" value={miss ? `falta ${reais(miss)} de ${reais(i.face)}` : `${reais(i.face)} integral`} parts={[[paid, "f-tinta"], [miss, "f-falta"]]} />
      <Bar label="Garantia do agente (vermelho = corte, tapa o buraco)" value={`${reais(cut)} cortados · ${reais(i.collateral - cut)} voltam`} parts={[[cut, "f-corte"], [i.collateral - cut, "f-volta"]]} />
      <Bar label="Investidores, depois agente" value={`${reais(inv)} + ${reais(total - inv)}`} parts={[[inv, "f-ok"], [total - inv, "f-tinta"]]} />
      {ent > inv ? <p className="bad">Perda dos investidores: {brl(ent - inv)}</p> : null}
    </div>
  );
}
