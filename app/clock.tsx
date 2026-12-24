"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Relógio regressivo; ao zerar, recarrega o estado da cadeia. */
export function Clock({ until }: { until: number }) {
  const [left, setLeft] = useState<number | null>(null);
  const router = useRouter();
  useEffect(() => {
    let fired = until * 1000 <= Date.now();
    const tick = () => {
      const s = Math.max(0, Math.round(until - Date.now() / 1000));
      setLeft(s);
      if (!s && !fired) { fired = true; router.refresh(); }
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [until, router]);
  if (left === null) return <span>…</span>;
  return <span className={left ? "warn" : "mut"}>{left ? `${Math.floor(left / 60)}m ${String(left % 60).padStart(2, "0")}s` : "encerrado"}</span>;
}

/** Atualiza o quadro sozinho. */
export function Live({ every = 8 }: { every?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), every * 1000);
    return () => clearInterval(t);
  }, [router, every]);
  return null;
}
