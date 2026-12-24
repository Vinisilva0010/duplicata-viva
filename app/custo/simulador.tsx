"use client";
import { useState } from "react";
import { adiantamentoPara, BCB_AM, conta } from "./conta";

const R = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const P = (v: number) => (Number.isFinite(v) ? `${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%` : "—");
const CAMPOS = [["face", "Valor de face (R$)"], ["dias", "Prazo (dias)"], ["adianta", "Adiantamento (R$)"], ["garantia", "Garantia do agente (R$)"], ["taxaPct", "Taxa da plataforma (%)"]] as const;

export function Simulador() {
  const [v, setV] = useState({ face: "100000", dias: "60", adianta: "93800", garantia: "5000", taxaPct: "0.35" });
  const n = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Number(x)])) as { face: number; dias: number; adianta: number; garantia: number; taxaPct: number };
  const valido = n.face > 0 && n.dias >= 1 && n.adianta > 0 && n.adianta < n.face && n.garantia >= 0 && n.taxaPct >= 0;
  const c = valido ? conta(n) : null;
  const preciso = valido ? adiantamentoPara(BCB_AM, n.face, n.dias, n.taxaPct) : 0;
  return (
    <div className="duo">
      <section className="titulo">
        <div className="cab"><b>Simulador</b><span className="mut">mude os números</span></div>
        {CAMPOS.map(([k, rotulo]) => (
          <label key={k}>{rotulo}<input type="number" inputMode="decimal" step={k === "taxaPct" ? "0.05" : "1"} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></label>
        ))}
      </section>
      <section className="titulo" aria-live="polite">
        {!c ? <p className="bad">O adiantamento precisa ser maior que zero e menor que o valor de face.</p> : (
          <>
            <div className="campos">
              <div><span>Fornecedor recebe</span><b>{R(c.liquido)}</b></div>
              <div><span>Custo total</span><b className="bad">{R(c.custo)}</b></div>
            </div>
            <span className="mut">Custo ao mês</span>
            <span className={`big ${c.custoMes > BCB_AM ? "bad" : "ok"}`}>{P(c.custoMes)}</span>
            <p>Média do mercado (Banco Central): <b>{P(BCB_AM)}</b> ao mês.{" "}
              {c.custoMes > BCB_AM ? <>Para empatar, o adiantamento teria de subir para <b>{R(preciso)}</b> (+{R(preciso - n.adianta)}).</> : "Abaixo da média."}</p>
            <div className="campos">
              <div><span>Investidor, ao mês, antes do hedge</span><b>{P(c.retornoInvestidorMes)}</b></div>
              <div><span>Pontos no leilão</span><b>{Math.round(c.pontos).toLocaleString("pt-BR")}</b></div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
