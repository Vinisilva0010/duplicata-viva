import { brl, getInvoice, toBrl } from "../../lib/chain";
import { readLink } from "../../lib/link";
import { noteOf } from "../../lib/store";
import { sacadoAction } from "../../lib/actions";

// Página do sacado: sem jargão de cripto.
export default async function Sacado({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let link;
  try {
    link = readLink(decodeURIComponent(token));
  } catch (e) {
    return <div className="box bad">{(e as Error).message}</div>;
  }
  const i = await getInvoice(BigInt(link.id));
  const note = noteOf(i.id);
  const Hidden = ({ act }: { act: string }) => (<><input type="hidden" name="token" value={token} /><input type="hidden" name="act" value={act} /></>);
  if (link.purpose === "pay")
    return (
      <div className="titulo">
        <h1>Pagar a duplicata {note.numero}</h1>
        <p>Valor: {brl(i.face)} · já pago: {brl(i.paid)} · <span className="warn">pagamento simulado</span></p>
        <form action={sacadoAction} className="inline"><Hidden act="pay" /><input name="valor" type="number" step="0.01" defaultValue={toBrl(i.face - i.paid)} /><button>Pagar</button></form>
        <p className="mut">Pagar menos que o total corta a garantia de quem avaliou a dívida.</p>
      </div>
    );
  return (
    <div className="titulo">
      <h1>Você deve esta duplicata?</h1>
      <p><b>{note.numero}</b> · {brl(i.face)} · prazo {note.termDays} dias</p>
      <p>Seu fornecedor quer receber antes. Ao confirmar, você declara que a dívida existe e que pagará o valor no vencimento. Nada muda no seu prazo.</p>
      <form action={sacadoAction} className="inline"><Hidden act="confirm" /><button className="ok">Confirmo a dívida</button></form>
      <form action={sacadoAction} className="inline"><Hidden act="contest" /><button className="danger">Não reconheço</button></form>
      <form action={sacadoAction} className="inline"><Hidden act="correct" /><input name="motivo" placeholder="O que está errado?" maxLength={200} /><button className="alt">Pedir correção</button></form>
      <p className="mut">Link de uso único, válido por 15 minutos. Demo: a assinatura do sacado é custodiada pela plataforma.</p>
    </div>
  );
}
