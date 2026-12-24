import Link from "next/link";
import { actors, allInvoices, brl, read, short } from "../lib/chain";
import { agentAddresses, CAPS, NAMES, shortfallBps } from "../lib/agents";
import { AGENTS, RATING_BPS } from "../../agent/price.mjs";
import { noteOf } from "../lib/store";
import { Board } from "./board";
import { Empty, InvLink, Money, Status, Table } from "../ui";

const pct = (bps: bigint) => (Number(bps) / 100).toLocaleString("pt-BR");

export default async function Console() {
  const addr = await agentAddresses();
  const sacado = actors().sacado.address;
  const [all, infos, history] = await Promise.all([allInvoices(), Promise.all(NAMES.map((n) => read<bigint[]>("agentInfo", [addr[n], sacado]))), shortfallBps()]);
  const held = all.filter((i) => Object.values(addr).includes(i.agent) && i.status >= 3 && i.status <= 5);
  return (
    <>
      <h1>Console dos agentes</h1>
      <div className="grid" data-guia="agentes">
        {NAMES.map((n, k) => {
          const [limit, locked, settled, cuts, total] = infos[k];
          return (
            <div key={n} className="titulo">
              <b>Agente {n}</b> <Link href={`/prova/agente/${addr[n]}`}>{short(addr[n])}</Link>
              <table><tbody>
                <tr><th>Session key</th><td>só <code>bid</code>, só este sacado, expira em até 48 h</td></tr>
                <tr><th>Teto por lance</th><td>adianta R$ {CAPS.maxAdvanceBrl.toLocaleString("pt-BR")} · garantia R$ {CAPS.maxCollateralBrl.toLocaleString("pt-BR")}</td></tr>
                <tr><th>Teto acumulado no sacado</th><td>{limit ? brl(limit) : "conta ainda não preparada"}</td></tr>
                <tr><th>Garantia travada</th><td>{brl(locked)}</td></tr>
                <tr><th>Liquidadas / com corte</th><td>{String(settled)} / {String(cuts)}</td></tr>
                <tr><th>Total cortado</th><td>{brl(total)}</td></tr>
                <tr><th>Preço (a.m.)</th><td>base {pct(AGENTS[n].baseBps)}% + risco A/B/C {Object.values(RATING_BPS).map((v: any) => pct(v)).join(" / ")}% + histórico {pct(history / 100n)}%</td></tr>
              </tbody></table>
            </div>
          );
        })}
      </div>
      <h2>Posições abertas</h2>
      {!held.length ? <Empty>Nenhuma garantia travada.</Empty> : (
        <Table head={["Duplicata", "Agente", "Adiantou", "Garantia", "Estado"]}>
          {held.map((i) => <tr key={String(i.id)}><td><InvLink id={i.id} label={noteOf(i.id).numero} /></td><td>{i.agent === addr.A ? "A" : "B"}</td><Money v={i.advance} /><Money v={i.collateral} /><td><Status s={i.status} /></td></tr>)}
        </Table>
      )}
      <h2>Calibração: desconto previsto × resultado</h2>
      <Board invoices={all.filter((i) => i.status === 6)} names={{ [addr.A]: "A", [addr.B]: "B" }} />
    </>
  );
}
