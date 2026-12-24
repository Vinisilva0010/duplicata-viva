import Link from "next/link";
import { allInvoices, brl, read, short } from "../lib/chain";
import { demo } from "../lib/demo";
import { agentAddresses, CAPS, NAMES } from "../lib/agents";
import { AGENTS, RATING_BPS } from "../../agent/price.mjs";
import { noteOf } from "../lib/store";
import { Board } from "./board";
import { Empty, InvLink, Money, Status, Table } from "../ui";

const pct = (bps: bigint) => (Number(bps) / 100).toLocaleString("pt-BR");

export default async function Console() {
  const addr = await agentAddresses();
  const sacados = demo().sacados.map((s) => s.address);
  // Teto e garantia travada são por sacado (somados); histórico de cortes é do agente.
  const [all, infos] = await Promise.all([
    allInvoices(),
    Promise.all(NAMES.map(async (n) => {
      const per = await Promise.all(sacados.map((s) => read<bigint[]>("agentInfo", [addr[n], s])));
      const sum = (k: number) => per.reduce((t, x) => t + x[k], 0n);
      return [sum(0), sum(1), per[0]?.[2] ?? 0n, per[0]?.[3] ?? 0n, per[0]?.[4] ?? 0n];
    })),
  ]);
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
                <tr><th>Session key</th><td>só <code>bid</code>, um sacado por chave, expira em até 48 h</td></tr>
                <tr><th>Teto por lance</th><td>adianta R$ {CAPS.maxAdvanceBrl.toLocaleString("pt-BR")} · garantia R$ {CAPS.maxCollateralBrl.toLocaleString("pt-BR")}</td></tr>
                <tr><th>Teto somado nos sacados</th><td>{limit ? brl(limit) : "conta ainda não preparada"}</td></tr>
                <tr><th>Garantia travada</th><td>{brl(locked)}</td></tr>
                <tr><th>Liquidadas / com corte</th><td>{String(settled)} / {String(cuts)}</td></tr>
                <tr><th>Total cortado</th><td>{brl(total)}</td></tr>
                <tr><th>Preço (a.m.)</th><td>base {pct(AGENTS[n].baseBps)}% + risco A/B/C {Object.values(RATING_BPS).map((v: any) => pct(v)).join(" / ")}% + até 1% pelos calotes daquele sacado</td></tr>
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
