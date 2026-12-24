"use client";
import { useRouter } from "next/navigation";
import { startTransition, useEffect, useState } from "react";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  const [causa, setCausa] = useState("Verificando a rede…");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch("/api/rede", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setCausa(d.causa))
      .catch(() => setCausa("O servidor local não respondeu. Ele ainda está rodando?"));
  }, []);
  // reset() sozinho não relê o servidor: é preciso o refresh na mesma transição.
  const retry = () => {
    setBusy(true);
    startTransition(() => {
      router.refresh();
      reset();
    });
  };
  return (
    <div className="titulo erro">
      <h1>Não deu para ler a cadeia</h1>
      <p>{causa}</p>
      <button onClick={retry} disabled={busy}>{busy ? "Tentando…" : "Tentar de novo"}</button>
    </div>
  );
}
