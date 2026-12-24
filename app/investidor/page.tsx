import Link from "next/link";
import { actors, allInvoices, brl, entitlement, events, read, usdg } from "../lib/chain";
import { noteOf } from "../lib/store";
import { investorAction } from "../lib/actions";
import { Live } from "../clock";
import { Empty, InvLink, Money, Notice, Status, Table, Tx } from "../ui";

/** Premissa não verificada: diferencial de juros por 60 dias. */
const HEDGE_PCT_60D = 1.5;

export default async function Investor({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; quem?: string }> }) {
  const q = await searchParams;
  const who = q.quem === "2" ? "2" : "1";
  const me = actors()[who === "2" ? "investor2" : "investor1"].address;
  const [all, log] = await Promise.all([allInvoices(), events()]);
  const mine = (await Promise.all(all.map(async (i) => ({ i, c: await read<bigint>("contribution", [i.id, me]) }))));
  const open = all.filter((i) => i.status === 4);
  const claims = log.filter((l) => l.eventName === "Claimed" && l.args.investor === me);
  const funded = log.filter((l) => l.eventName === "Funded" && l.args.investor === me);
  return (
    <>
      <Live every={15} />
      <h1>Investidor {who} <Link href={`/investidor?quem=${who === "1" ? 2 : 1}`}>(trocar)</Link></h1>
      <Notice q={q} />
      <div className="box warn" data-guia="investidor">
        Risco: a garantia do agente cobre só a primeira perda (cerca de 3% a 5% da face). Acima disso o prejuízo é seu, até 100% do aporte. Não há promessa de rendimento.
        Câmbio: o recebível é em reais; sem hedge a variação é sua. Custo estimado de hedge (simulado, não descontado nas contas abaixo): ~{HEDGE_PCT_60D.toLocaleString("pt-BR")}% em 60 dias.
      </div>
      <h2>Captações abertas (fração mínima {Number((await read<any[]>("config"))[4]) / 1e6} mUSDG)</h2>
      {!open.length ? <Empty>Nenhuma captação aberta.</Empty> : (
        <Table head={["Duplicata", "Falta", "Retorno bruto se pago integral", "Perda coberta até", "Aportar (mUSDG)"]}>
          {open.map((i) => (
            <tr key={String(i.id)}>
              <td><InvLink id={i.id} label={noteOf(i.id).numero} /></td>
              <td className="n">{usdg(i.advance - i.funded)}</td>
              <td className="n">{(Number((entitlement(i.face, i.advance) * 1_000_000n) / i.advance) / 10_000 - 100).toFixed(2)}% em {noteOf(i.id).termDays} dias</td>
              <Money v={i.collateral} />
              <td>
                <form action={investorAction} className="inline">
                  <input type="hidden" name="id" value={String(i.id)} /><input type="hidden" name="act" value="fund" /><input type="hidden" name="who" value={who} />
                  <input name="valor" type="number" step="0.000001" defaultValue={Math.min(50, Number(i.advance - i.funded) / 1e6)} /><button>Aportar</button>
                </form>
              </td>
            </tr>
          ))}
        </Table>
      )}
      <h2>Minhas posições</h2>
      {!mine.some((m) => m.c > 0n) && !claims.length ? <Empty>Sem posição.</Empty> : (
        <Table head={["Duplicata", "Estado", "Aportado", "A receber", "Perda", ""]}>
          {mine.filter((m) => m.c > 0n).map(({ i, c }) => {
            const due = i.status === 7 ? c : i.status === 6 ? (c * i.pot) / i.advance : (c * entitlement(i.face, i.advance)) / i.advance;
            const loss = i.status === 6 && i.pot < entitlement(i.face, i.advance) ? (c * (entitlement(i.face, i.advance) - i.pot)) / i.advance : 0n;
            return (
              <tr key={String(i.id)}>
                <td><InvLink id={i.id} label={noteOf(i.id).numero} /></td><td><Status s={i.status} /></td>
                <td className="n">{usdg(c)}</td>
                <td className="n">{usdg(due)}</td>
                <td className={`n ${loss ? "bad" : ""}`}>{loss ? `${usdg(loss)} (${brl(loss)})` : "—"}</td>
                <td>{i.status >= 6 ? <form action={investorAction} className="inline"><input type="hidden" name="id" value={String(i.id)} /><input type="hidden" name="act" value="claim" /><input type="hidden" name="who" value={who} /><button>Retirar</button></form> : null}</td>
              </tr>
            );
          })}
        </Table>
      )}
      <h2>Aportes e pagamentos</h2>
      {!funded.length && !claims.length ? <Empty>Nada ainda.</Empty> : (
        <Table head={["Duplicata", "Movimento", "Valor", "Tx"]}>
          {[...funded, ...claims].map((l, k) => <tr key={k}><td><InvLink id={l.args.id} label={noteOf(l.args.id).numero} /></td><td>{l.eventName === "Funded" ? "aporte" : "recebimento"}</td><td className="n">{usdg(l.args.amount)}</td><td><Tx hash={l.hash} /></td></tr>)}
        </Table>
      )}
    </>
  );
}
