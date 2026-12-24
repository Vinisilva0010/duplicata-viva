import { allInvoices, brl, read, toBrl } from "../lib/chain";
import { demo } from "../lib/demo";
import { load, noteOf } from "../lib/store";
import { amendInvoice, newLink, setPause } from "../lib/actions";
import { Empty, InvLink, Money, Notice, Table } from "../ui";

export default async function Ops({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; link?: string }> }) {
  const q = await searchParams;
  const sacados = demo().sacados;
  const [all, config, expo] = await Promise.all([allInvoices(), read<any[]>("config"), Promise.all(sacados.map((s) => read<bigint[]>("sacadoInfo", [s.address])))]);
  const queue = all.filter((i) => i.status === 1 || (i.status === 5 && i.paid < i.face));
  const disputed = all.filter((i) => i.status === 2);
  const { flags } = load();
  return (
    <>
      <h1>Operação</h1>
      <Notice q={q} />
      {q.link?.startsWith("/s/") ? <div className="msg ok">Link do sacado (uso único, 15 min): <a href={q.link}>abrir como sacado</a></div> : null}
      <h2>Fila: confirmar e cobrar</h2>
      {!queue.length ? <Empty>Fila vazia.</Empty> : (
        <Table head={["Duplicata", "Face", "Pendência", "Link do sacado"]}>
          {queue.map((i) => (
            <tr key={String(i.id)}>
              <td><InvLink id={i.id} label={noteOf(i.id).numero} /></td><Money v={i.face} />
              <td>{i.status === 1 ? "confirmação" : "pagamento"}</td>
              <td><form action={newLink} className="inline"><input type="hidden" name="id" value={String(i.id)} /><input type="hidden" name="purpose" value={i.status === 1 ? "confirm" : "pay"} /><button>Gerar link</button></form></td>
            </tr>
          ))}
        </Table>
      )}
      <h2>Sinalizadas</h2>
      {disputed.map((i) => (
        <div key={String(i.id)} className="box">
          <InvLink id={i.id} label={noteOf(i.id).numero} /> contestada.
          <form action={amendInvoice} className="inline"><input type="hidden" name="id" value={String(i.id)} /> nova face R$ <input name="face" type="number" defaultValue={toBrl(i.face)} /><button>Corrigir e devolver ao sacado</button></form>
        </div>
      ))}
      {!flags.length && !disputed.length ? <Empty>Nada sinalizado.</Empty> : flags.slice(0, 20).map((f, k) => <div key={k} className="mut">{new Date(f.at).toLocaleString("pt-BR")} — {f.text}</div>)}
      <div data-guia="garantia">
      <h2>Parâmetros</h2>
      <table><tbody>
        <tr><th>Taxa</th><td>0,35% da face</td></tr>
        <tr><th>Parte do agente no desconto</th><td>20%</td></tr>
        <tr><th>Garantia mínima / pontua até</th><td>3% / 10% da face, peso 0,5</td></tr>
        <tr><th>Carência</th><td>{String(config[3])} s</td></tr>
        <tr><th>Fração mínima</th><td>{Number(config[4]) / 1e6} mUSDG</td></tr>
        {sacados.map((s, k) => <tr key={s.address}><th>Exposição · {s.nome}</th><td>{brl(expo[k][1])} de {brl(expo[k][0])}</td></tr>)}
        <tr><th>Pausa de emergência</th><td>
          <span className={config[5] ? "bad" : "ok"}>{config[5] ? "LIGADA" : "desligada"}</span>{" "}
          <form action={setPause} className="inline"><input type="hidden" name="paused" value={config[5] ? "0" : "1"} /><button className="alt">{config[5] ? "Desligar" : "Ligar"}</button></form>
          <span className="mut"> bloqueia entradas; saques, reembolsos e liquidação seguem.</span>
        </td></tr>
      </tbody></table>
      </div>
    </>
  );
}
