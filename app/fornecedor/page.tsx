import { actors, allInvoices, brl, engineAbi, events, fee, pub, ENGINE } from "../lib/chain";
import { load, noteOf } from "../lib/store";
import { submitInvoice, supplierAction } from "../lib/actions";
import { Live } from "../clock";
import { Empty, InvLink, Money, Notice, Status, Table, Tx } from "../ui";

import { demo } from "../lib/demo";
import { UsarDesteNavegador } from "../carteira";

export default async function Supplier({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const me = actors().supplier.address;
  const [all, log] = await Promise.all([allInvoices(), events()]);
  const mine = all.filter((i) => i.supplier === me);
  const receipts = log.filter((l) => l.eventName === "Released");
  const corrections = load().corrections;
  // relógio da cadeia, não o do computador: é o que o contrato usa para liberar o aceite
  const now = Number((await pub.getBlock()).timestamp);
  // Prazo de aceite vencido: o contrato não devolve a janela, então pergunta a ele.
  const lapsed = new Set(
    (await Promise.all(
      mine.filter((i) => i.status === 3 && i.advance > 0n && now >= Number(i.auctionEnd)).map((i) =>
        pub.simulateContract({ account: me, address: ENGINE, abi: engineAbi, functionName: "accept", args: [i.id] })
          .then(() => null)
          .catch((e) => (String(e.shortMessage ?? e).includes("TooLate") || String(e.message).includes("TooLate") ? i.id : null)),
      ),
    )).filter((x) => x !== null),
  );
  return (
    <>
      <Live every={15} />
      <h1>Fornecedor</h1>
      <Notice q={await searchParams} />
      <div className="box" data-guia="duplicata">
        <b>Enviar nota</b> <span className="mut">— use só dados fictícios. Documentos não são guardados nem vão à cadeia; só o HMAC.</span>
        <form action={submitInvoice}>
          <div className="grid">
            <div>
              <label>Seu documento (14 dígitos, fictício)<input name="emitente" defaultValue="11111111000111" required inputMode="numeric" /></label>
              <label>Documento do sacado (fictício)<input name="sacadoDoc" defaultValue="22222222000122" required inputMode="numeric" /></label>
              <label>Número da duplicata<input name="numero" defaultValue="NF-1001/1" required maxLength={30} /></label>
              <label>Sacado (fictício)<select name="sacado">{demo().sacados.map((s) => <option key={s.address} value={s.address}>{s.nome} · {s.setor}</option>)}</select></label>
              <label>Ou carteira própria do sacado<input name="carteira" placeholder="0x…" maxLength={42} /></label>
              <UsarDesteNavegador campo="carteira" />
            </div>
            <div>
              <label>Valor de face (R$)<input name="face" type="number" defaultValue={100000} min={1000} required /></label>
              <label>Adiantamento mínimo aceito (R$)<input name="minimo" type="number" defaultValue={90000} required /></label>
              <label>Prazo em dias (simulado)<input name="prazo" type="number" defaultValue={60} min={1} max={180} /></label>
              <label>Duração do leilão (segundos)<input name="leilao" type="number" defaultValue={120} min={30} max={3600} /></label>
            </div>
          </div>
          <button>Registrar com trava de duplicidade</button>
        </form>
      </div>
      <h2>Minhas duplicatas</h2>
      {!mine.length ? <Empty>Nenhuma ainda.</Empty> : (
        <Table head={["Duplicata", "Face", "Confirmação", "Melhor lance", "Você receberia", "Estado", "Decisão"]}>
          {mine.map((i) => (
            <tr key={String(i.id)}>
              <td><InvLink id={i.id} label={noteOf(i.id).numero} /></td>
              <Money v={i.face} />
              <td>{i.status === 1 ? <span className="warn">aguardando sacado</span> : i.status === 2 ? <span className="bad">{corrections[String(i.id)] ?? "contestada"}</span> : <span className="ok">confirmada</span>}</td>
              <Money v={i.advance} />
              <Money v={i.advance ? i.advance - fee(i.face) : 0n} />
              <td><Status s={i.status} /></td>
              <td>
                {i.status === 3 && i.advance > 0n && now >= Number(i.auctionEnd) ? (lapsed.has(i.id) ? (["refuse"] as const) : (["accept", "refuse"] as const)).map((a) => (
                  <form key={a} action={supplierAction} className="inline">
                    <input type="hidden" name="id" value={String(i.id)} /><input type="hidden" name="act" value={a} />
                    <button className={a === "refuse" ? "alt" : ""}>{a === "accept" ? "Aceitar" : lapsed.has(i.id) ? "Prazo vencido: liberar garantia" : "Recusar"}</button>
                  </form>
                )) : i.status === 3 && !i.advance && now >= Number(i.auctionEnd) ? (
                  <form action={supplierAction} className="inline"><input type="hidden" name="id" value={String(i.id)} /><input type="hidden" name="act" value="reopen" /><button>Reabrir (sem lance)</button></form>
                ) : <span className="mut">{i.status === 3 ? (i.advance ? "aguarde o fim do leilão" : "sem lances ainda") : "—"}</span>}
              </td>
            </tr>
          ))}
        </Table>
      )}
      <h2>Recibos</h2>
      {!receipts.length ? <Empty>Nenhum repasse ainda.</Empty> : (
        <Table head={["Duplicata", "Recebido", "Taxa", "Tx"]}>
          {receipts.map((l) => <tr key={l.hash}><td><InvLink id={l.args.id} label={noteOf(l.args.id).numero} /></td><td className="n">{brl(l.args.toSupplier)}</td><td className="n">{brl(l.args.fee)}</td><td><Tx hash={l.hash} /></td></tr>)}
        </Table>
      )}
    </>
  );
}
