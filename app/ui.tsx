import Link from "next/link";
import { Children, cloneElement, isValidElement, type ReactElement } from "react";
import { EXPLORER, STATUS, brl, short } from "./lib/chain";

export const Tx = ({ hash }: { hash: string }) =>
  EXPLORER ? <a className="num" href={`${EXPLORER}/tx/${hash}`} target="_blank" rel="noreferrer">{short(hash)}</a> : <span className="num">{short(hash)}</span>;

export const Stamp = ({ tone = "", children }: { tone?: "" | "ok" | "bad" | "pend"; children: React.ReactNode }) => <span className={`stamp ${tone}`}>{children}</span>;

export function Status({ s }: { s: number }) {
  const tone = s === 6 || s === 5 ? "ok" : s === 2 || s === 7 ? "bad" : s === 1 ? "pend" : "";
  return <Stamp tone={tone}>{STATUS[s]}</Stamp>;
}

export function Notice({ q }: { q: { ok?: string; erro?: string } }) {
  if (q.erro) return <div className="msg bad">{q.erro}</div>;
  if (!q.ok) return null;
  return <div className={`msg ${/BLOQUEADO|recusado/.test(q.ok) ? "warn" : "ok"}`}>{q.ok}</div>;
}

export const Empty = ({ children }: { children: React.ReactNode }) => <div className="box mut">{children}</div>;
export const Money = ({ v, ...rest }: { v: bigint }) => <td className="n" {...rest}>{v ? brl(v) : "—"}</td>;
export const InvLink = ({ id, label }: { id: bigint; label: string }) => <Link href={`/leilao/${id}`}><b>{label}</b></Link>;

/** No celular cada linha vira um cartão; o nome da coluna vai junto em data-label. */
export function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  const rows = Children.map(children, (row) => {
    if (!isValidElement(row)) return row;
    const cells = Children.toArray((row as ReactElement<{ children?: React.ReactNode }>).props.children);
    return cloneElement(row as ReactElement<any>, {}, cells.map((c, k) => (isValidElement(c) ? cloneElement(c as ReactElement<any>, { "data-label": head[k] }) : c)));
  });
  return (
    <div className="scroll">
      <table className="cartoes">
        <thead><tr>{head.map((h, k) => <th key={k}>{h}</th>)}</tr></thead>
        <tbody>{rows}</tbody>
      </table>
    </div>
  );
}
