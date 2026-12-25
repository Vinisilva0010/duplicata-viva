import Link from "next/link";
import "./globals.css";
import { ENGINE, EXPLORER, NETWORK, short, soLeitura } from "./lib/chain";
import { Nav } from "./nav";
import { AjudaTela, Guia, VerGuia } from "./guia";

export const metadata = { title: "Duplicata Viva — protótipo em testnet" };
export const dynamic = "force-dynamic";
export const viewport = { width: "device-width", initialScale: 1 };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <header>
          <div className="wrap">
            <Link className="marca" href="/">Duplicata Viva<small>borderô em testnet</small></Link>
            <VerGuia />
            <AjudaTela />
            <Nav />
          </div>
        </header>
        <main className="wrap">
          {soLeitura() ? <div className="msg">Somente leitura: dados da testnet ao vivo. Para clicar e enviar transações, rode <code>pnpm demo</code>.</div> : null}
          {children}
        </main>
        <footer className="wrap">
          Protótipo sem valor real e sem oferta. <b>Simulado:</b> nota, sacado, risco, câmbio (R$ 5,00 = 1 mUSDG), hedge, registradora e prazo. <b>mUSDG é mock.</b>{" "}
          {NETWORK} · motor em Solidity (referência Rust/Stylus) {EXPLORER ? <a href={`${EXPLORER}/address/${ENGINE}`}>{short(ENGINE)}</a> : short(ENGINE)}
        </footer>
        <Guia />
      </body>
    </html>
  );
}
