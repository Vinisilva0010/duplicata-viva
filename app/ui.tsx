import Link from "next/link";
import { EXPLORER, STATUS, brl, short } from "./lib/chain";

export const Tx = ({ hash }: { hash: string }) =>
  EXPLORER ? <a href={`${EXPLORER}/tx/${hash}`} target="_blank" rel="noreferrer">{short(hash)}</a> : <span>{short(hash)}</span>;

export function Status({ s }: { s: number }) {
  const cls = s === 6 ? "ok" : s === 2 || s === 7 ? "bad" : s === 1 || s === 4 ? "warn" : "";
  return <span className={cls}>{STATUS[s]}</span>;
}

export function Notice({ q }: { q: { ok?: string; erro?: string } }) {
  if (q.erro) return <div className="msg bad">{q.erro}</div>;
  if (!q.ok) return null;
  return <div className={`msg ${/BLOQUEADO|recusado/.test(q.ok) ? "warn" : "ok"}`}>{q.ok}</div>;
}

export const Empty = ({ children }: { children: React.ReactNode }) => <div className="box mut">{children}</div>;
export const Money = ({ v }: { v: bigint }) => <td className="n">{v ? brl(v) : "—"}</td>;
export const InvLink = ({ id, label }: { id: bigint; label: string }) => <Link href={`/leilao/${id}`}>{label}</Link>;
export function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="scroll">
      <table>
        <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
