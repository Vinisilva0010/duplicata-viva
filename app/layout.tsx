import Link from "next/link";
import "./globals.css";
import { ENGINE, EXPLORER, NETWORK, short } from "./lib/chain";

export const metadata = { title: "Duplicata Viva — protótipo em testnet" };
export const dynamic = "force-dynamic";
export const viewport = { width: "device-width", initialScale: 1 };

export default function Layout({ children }: { children: React.ReactNode }) {
  const nav = [["/", "Leilões"], ["/fornecedor", "Fornecedor"], ["/investidor", "Investidor"], ["/agentes", "Agentes"], ["/atrasos", "Atrasos e disputas"], ["/operacao", "Operação"]];
  return (
    <html lang="pt-BR">
      <body>
        <header>
          <b>DUPLICATA VIVA</b>
          {nav.map(([h, t]) => <Link key={h} href={h}>{t}</Link>)}
          <span className="mut">{NETWORK} · motor {EXPLORER ? <a href={`${EXPLORER}/address/${ENGINE}`}>{short(ENGINE)}</a> : short(ENGINE)}</span>
        </header>
        <div className="sim">
          Protótipo sem valor real e sem oferta. SIMULADO: notas, sacado, risco, câmbio (R$ 5,00 = 1 mUSDG), hedge, registradora e prazos comprimidos. mUSDG é token MOCK.
          Motor em testnet: porte Solidity da referência Rust/Stylus.
        </div>
        <main>{children}</main>
      </body>
    </html>
  );
}
