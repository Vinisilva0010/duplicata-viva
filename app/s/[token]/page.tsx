import { brl, getInvoice, short, toBrl, when } from "../../lib/chain";
import { typedData } from "../../lib/assinatura";
import { readLink } from "../../lib/link";
import { noteOf } from "../../lib/store";
import { sacadoAction } from "../../lib/actions";
import { Assinar } from "./assinar";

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
  if (link.purpose === "pay")
    return (
      <div className="titulo">
        <h1>Pagar a duplicata {note.numero}</h1>
        <p>Valor: {brl(i.face)} · já pago: {brl(i.paid)} · <span className="warn">pagamento simulado em token mock</span></p>
        <form action={sacadoAction} className="inline"><input type="hidden" name="token" value={token} /><input type="hidden" name="act" value="pay" /><input name="valor" type="number" step="0.01" defaultValue={toBrl(i.face - i.paid)} /><button>Pagar</button></form>
        <p className="mut">Pagar menos que o total corta a garantia de quem avaliou a dívida.</p>
      </div>
    );
  if (i.status !== 1) return <div className="box">Esta duplicata já teve resposta do sacado.</div>;
  const validade = Math.floor(link.exp / 1000);
  const [sim, nao] = await Promise.all([typedData(i, true, validade), typedData(i, false, validade)]);
  return (
    <div className="titulo">
      <h1>Você deve esta duplicata?</h1>
      <div className="campos">
        <div><span>Valor</span><b>{brl(i.face)}</b></div>
        <div><span>Vencimento{Number(i.due) - Date.now() / 1000 < 86_400 ? " (comprimido no demo)" : ""}</span><b>{when(i.due)}</b></div>
        <div><span>Fornecedor</span><b>{note.fornecedor ?? "Fornecedor (fictício)"}</b></div>
      </div>
      <p>Nota {note.numero} · carteira do fornecedor {short(i.supplier)} · sua carteira {short(i.sacado)}</p>
      <p><b>Sem a sua assinatura o leilão não abre.</b> Ao confirmar, você declara que a dívida existe e que pagará no vencimento. Nada muda no seu prazo e você não paga taxa de rede.</p>
      <Assinar token={token} sacado={i.sacado} sim={sim} nao={nao} />
      <p className="mut">Link de uso único, válido até {new Date(link.exp).toLocaleTimeString("pt-BR")}. A chave do sacado fica com o sacado; a plataforma só envia a assinatura.</p>
    </div>
  );
}
