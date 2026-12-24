"use client";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="box bad">
      Não foi possível ler a rede agora (RPC público limitado ou fora do ar). <button onClick={reset}>Tentar de novo</button>
    </div>
  );
}
