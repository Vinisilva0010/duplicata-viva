import { allInvoices } from "../lib/chain";
import { load, noteOf } from "../lib/store";
import { Live } from "../clock";
import { Empty, InvLink, Status } from "../ui";
import { Waterfall } from "../waterfall";

export default async function Late() {
  const all = await allInvoices();
  const now = Date.now() / 1000;
  const late = all.filter((i) => (i.status === 5 && now >= Number(i.due)) || (i.status === 6 && i.paid < i.face));
  const disputed = all.filter((i) => i.status === 2);
  const corrections = load().corrections;
  return (
    <>
      <Live every={15} />
      <h1>Atrasos e disputas</h1>
      <h2>Vencidas ou pagas a menos</h2>
      {!late.length ? <Empty>Nenhum atraso.</Empty> : (
        <div className="grid">
          {late.map((i) => (
            <div key={String(i.id)} className="titulo" data-guia="cascata">
              <InvLink id={i.id} label={noteOf(i.id).numero} /> · <Status s={i.status} />
              <Waterfall i={i} paid={i.paid} />
            </div>
          ))}
        </div>
      )}
      <h2>Disputas do sacado</h2>
      {!disputed.length ? <Empty>Nenhuma disputa.</Empty> : disputed.map((i) => (
        <div key={String(i.id)} className="box"><InvLink id={i.id} label={noteOf(i.id).numero} /> — {corrections[String(i.id)] ?? "Dívida contestada"}. Sem leilão e sem dinheiro em risco.</div>
      ))}
    </>
  );
}
