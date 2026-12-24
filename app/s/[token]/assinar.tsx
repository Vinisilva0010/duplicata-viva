"use client";
import { useState } from "react";
import { sacadoAction } from "../../lib/actions";
import { contaDoNavegador } from "../../carteira";

const RESPOSTAS = [["confirm", "Confirmo a dívida", "ok"], ["contest", "Não reconheço", "danger"], ["correct", "Pedir correção", "alt"]] as const;

export function Assinar({ token, sacado, sim, nao }: { token: string; sacado: string; sim: any; nao: any }) {
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);
  const [motivo, setMotivo] = useState("");
  const igual = (a: string) => a.toLowerCase() === sacado.toLowerCase();

  async function assinar(como: "extensao" | "navegador", act: string) {
    setErro(""); setBusy(true);
    try {
      const data = act === "confirm" ? sim : nao;
      let assinatura: string;
      if (como === "navegador") {
        const conta = contaDoNavegador(false);
        if (!conta || !igual(conta.address)) throw new Error("A chave guardada neste navegador não é a deste sacado.");
        assinatura = await conta.signTypedData(data);
      } else {
        const eth = (window as any).ethereum;
        if (!eth) throw new Error("Nenhuma extensão de carteira encontrada.");
        const [from] = await eth.request({ method: "eth_requestAccounts" });
        if (!igual(from)) throw new Error("A carteira conectada não é a deste sacado.");
        await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: `0x${data.domain.chainId.toString(16)}` }] });
        assinatura = await eth.request({ method: "eth_signTypedData_v4", params: [from, JSON.stringify(data)] });
      }
      const f = new FormData();
      for (const [k, v] of Object.entries({ token, act, assinatura, motivo })) f.set(k, v);
      await sacadoAction(f);
    } catch (e) {
      // o redirecionamento da server action passa por aqui e precisa seguir
      if (String((e as any)?.digest).startsWith("NEXT_REDIRECT")) throw e;
      setErro((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {erro ? <div className="msg bad">{erro}</div> : null}
      {(["navegador", "extensao"] as const).map((como) => (
        <div key={como} className="assinar">
          <span className="mut">{como === "navegador" ? "Assinar com a chave de teste deste navegador" : "Assinar com minha carteira (extensão)"}</span>
          {RESPOSTAS.map(([act, label, cls]) => <button key={act} className={cls} disabled={busy} onClick={() => assinar(como, act)}>{label}</button>)}
        </div>
      ))}
      <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Se pedir correção: o que está errado?" maxLength={200} style={{ width: "100%" }} />
      <details>
        <summary>Assinar fora do navegador</summary>
        {([["confirm", sim, "Para confirmar"], ["contest", nao, "Para recusar"]] as const).map(([act, data, titulo]) => (
          <form key={act} action={sacadoAction}>
            <label>{titulo}: assine esta mensagem<textarea readOnly rows={4} data-tipo={act} defaultValue={JSON.stringify(data)} /></label>
            <input type="hidden" name="token" value={token} /><input type="hidden" name="act" value={act} />
            <input name="assinatura" placeholder="0x… assinatura" required /> <button>Enviar assinatura</button>
          </form>
        ))}
      </details>
    </>
  );
}
