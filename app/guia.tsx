"use client";
// Guia com balões: aponta para elementos marcados com data-guia="chave".
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

// `alvos`: rota (prefixo) → âncora. A primeira é a rota para onde o guia navega.
const PASSOS: { titulo: string; texto: string; alvos: [string, string][] }[] = [
  { titulo: "Quadro de leilões", texto: "Aqui ficam duplicatas que o sacado já confirmou. Sem confirmação, não abre leilão.", alvos: [["/", "quadro"]] },
  { titulo: "Duplicata de R$ 100.000", texto: "O fornecedor quer receber antes do vencimento. O valor de face é R$ 100.000 em 60 dias.", alvos: [["/", "duplicata"], ["/fornecedor", "duplicata"]] },
  { titulo: "Agente A contra B", texto: "Não vence só quem adianta mais. A adianta R$ 93.800 e trava R$ 5.000 de garantia: pontuação 96.300. B adianta R$ 94.200 com R$ 3.000: pontuação 95.700.", alvos: [["/", "agentes"], ["/agentes", "agentes"]] },
  { titulo: "Garantia de primeira perda", texto: "Se o sacado pagar menos, a garantia do agente é cortada antes de o investidor perder.", alvos: [["/", "garantia"], ["/operacao", "garantia"]] },
  { titulo: "Investidor", texto: "Investidores financiam em frações pequenas. O dinheiro só sai do escrow com sacado confirmado, leilão fechado e financiamento completo.", alvos: [["/investidor", "investidor"]] },
  { titulo: "Cascata do calote", texto: "Se o sacado pagar R$ 96.000, cortam R$ 4.000 da garantia e os investidores recebem R$ 98.760 nesta demo.", alvos: [["/", "cascata"], ["/atrasos", "cascata"]] },
  { titulo: "Prova pública", texto: "Aqui ficam contrato, transações e limites da chave do agente. Dá para conferir sem confiar na tela.", alvos: [["/prova", "prova"]] },
];
const VISTO = "dv-guia-visto";
const rota = (path: string, base: string) => (base === "/" ? path === "/" : path === base || path.startsWith(`${base}/`));
const passoDaTela = (path: string) => {
  const i = ["/fornecedor", "/agentes", "/operacao", "/investidor", "/atrasos", "/prova"].findIndex((r) => rota(path, r));
  return i < 0 ? 0 : [1, 2, 3, 4, 5, 6][i];
};

export function Guia() {
  const path = usePathname();
  const router = useRouter();
  const [passo, setPasso] = useState<number | null>(null);
  const [box, setBox] = useState<DOMRect | null>(null);
  const [vw, setVw] = useState({ w: 1200, h: 800 });

  const abrir = useCallback((n: number) => setPasso(n), []);
  const fechar = useCallback(() => {
    try { localStorage.setItem(VISTO, "1"); } catch {}
    setPasso(null);
  }, []);

  useEffect(() => {
    const q = new URLSearchParams(location.search).get("guia");
    let visto = false;
    try { visto = localStorage.getItem(VISTO) === "1"; } catch {}
    if (q !== null) { if (+q >= 1 && +q <= PASSOS.length) setPasso(+q - 1); }
    else if (!visto) {
      // Sozinho, nunca tira a pessoa da tela em que ela chegou.
      const aqui = passoDaTela(location.pathname);
      if (location.pathname === "/" || aqui > 0) setPasso(aqui);
    }
    const ouvir = (e: Event) => abrir((e as CustomEvent<number | null>).detail ?? passoDaTela(location.pathname));
    window.addEventListener("guia", ouvir);
    return () => window.removeEventListener("guia", ouvir);
  }, [abrir]);

  const p = passo === null ? null : PASSOS[passo];
  const alvo = p?.alvos.find(([r]) => rota(path, r));

  useEffect(() => {
    if (!p) return;
    if (!alvo) { setBox(null); router.push(p.alvos[0][0]); return; }
    let rolou = false;
    const medir = () => {
      setVw({ w: window.innerWidth, h: window.innerHeight });
      const el = document.querySelector(`[data-guia="${alvo[1]}"]`);
      if (!el) return setBox(null);
      if (!rolou) {
        rolou = true;
        const r = el.getBoundingClientRect();
        const topo = window.innerWidth <= 760 || r.height > window.innerHeight * 0.5 ? 12 : (window.innerHeight - r.height) / 3;
        // Quadro já à vista na primeira tela: não rola, para o mecanismo acima continuar visível.
        const jaVisivel = alvo[1] === "quadro" && window.innerWidth > 760 && window.scrollY === 0 && r.top < window.innerHeight * 0.75;
        if (!jaVisivel) window.scrollBy({ top: r.top - topo });
      }
      setBox(el.getBoundingClientRect());
    };
    medir();
    const t = setInterval(medir, 300);
    window.addEventListener("scroll", medir, true);
    return () => { clearInterval(t); window.removeEventListener("scroll", medir, true); };
  }, [passo, path]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (passo === null) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") fechar();
      if (e.key === "ArrowRight") setPasso((n) => Math.min(PASSOS.length - 1, n! + 1));
      if (e.key === "ArrowLeft") setPasso((n) => Math.max(0, n! - 1));
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [passo, fechar]);

  if (!p || passo === null) return null;
  const mobile = vw.w <= 760;
  const ultimo = passo === PASSOS.length - 1;
  // Desktop: abaixo do alvo, acima se não couber; alvo alto demais: canto inferior direito.
  let pos: React.CSSProperties = { right: 16, bottom: 16 };
  let seta = "";
  if (!mobile && box) {
    const left = Math.min(Math.max(12, box.left), vw.w - 476);
    if (vw.h - box.bottom > 230) { pos = { left, top: box.bottom + 14 }; seta = "cima"; }
    else if (box.top > 230 && box.bottom <= vw.h) { pos = { left, bottom: vw.h - box.top + 14 }; seta = "baixo"; }
  }
  return (
    <>
      {box ? <div className="guia-foco" style={{ left: box.left - 6, top: box.top - 6, width: box.width + 12, height: box.height + 12 }} /> : <div className="guia-fundo" />}
      <div className={`guia-balao ${seta}`} style={mobile ? undefined : pos} role="dialog" aria-label={`Guia, passo ${passo + 1} de ${PASSOS.length}`} aria-live="polite">
        <div className="guia-topo">
          <span className="stamp ok">{passo + 1} de {PASSOS.length}</span>
          <button className="alt" onClick={fechar} aria-label="Fechar o guia">Fechar ✕</button>
        </div>
        <b>{p.titulo}</b>
        <p>{p.texto}</p>
        <div className="guia-botoes">
          <button className="alt" disabled={!passo} onClick={() => setPasso(passo - 1)}>Voltar</button>
          <button onClick={() => (ultimo ? fechar() : setPasso(passo + 1))}>{ultimo ? "Concluir" : "Próximo"}</button>
          {ultimo ? null : <button className="alt pular" onClick={fechar}>Pular</button>}
        </div>
      </div>
    </>
  );
}

export const VerGuia = () => <button className="ok ver-guia" onClick={() => window.dispatchEvent(new CustomEvent("guia", { detail: 0 }))}>Ver como funciona</button>;
export const AjudaTela = () => <button className="alt ajuda" title="Explicar esta tela" aria-label="Explicar esta tela" onClick={() => window.dispatchEvent(new CustomEvent("guia", { detail: null }))}>?</button>;
