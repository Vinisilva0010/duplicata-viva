"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [["/", "Leilões"], ["/fornecedor", "Fornecedor"], ["/investidor", "Investidor"], ["/agentes", "Agentes"], ["/custo", "Custo"], ["/atrasos", "Atrasos e disputas"], ["/operacao", "Operação"], ["/prova", "Prova pública"]];

export function Nav() {
  const path = usePathname();
  return (
    <nav>
      {ITEMS.map(([h, t]) => <Link key={h} href={h} aria-current={path === h || (h === "/prova" && path.startsWith("/prova/")) ? "page" : undefined}>{t}</Link>)}
    </nav>
  );
}
