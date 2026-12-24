import { CHAIN_ID, pub } from "../../lib/chain";

export const dynamic = "force-dynamic";

/** Diagnóstico para a tela de erro: diz o que falhou sem expor caminho nem segredo. */
export async function GET() {
  try {
    const id = await pub.getChainId();
    if (id !== CHAIN_ID) return Response.json({ ok: false, causa: `O RPC respondeu a rede ${id}; o app espera a ${CHAIN_ID}.` });
    return Response.json({ ok: true, causa: "A rede responde agora. A falha foi momentânea ou está na leitura dos contratos." });
  } catch (e) {
    let t = "";
    for (let x: any = e, k = 0; x && k < 6; x = x.cause, k++) t += ` ${x.message ?? x} ${x.code ?? ""}`;
    const causa = /ENOTFOUND|EAI_AGAIN|getaddrinfo/.test(t)
      ? "O DNS não resolveu o endereço do RPC. Suba o app com pnpm dev, que liga o proxy local."
      : /429|rate/i.test(t)
        ? "O RPC público recusou por excesso de pedidos (429). Espere alguns segundos."
        : /ECONNREFUSED/.test(t)
          ? "Nada responde no endereço do RPC (proxy ou rede local desligados)."
          : /fetch failed|timeout|HTTP request failed|502/i.test(t)
            ? "O RPC não respondeu (sem internet ou serviço fora do ar)."
            : "O RPC devolveu um erro inesperado; veja o terminal do servidor.";
    return Response.json({ ok: false, causa });
  }
}
