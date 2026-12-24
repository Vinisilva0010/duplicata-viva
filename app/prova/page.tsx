import { ENGINE, EXPLORER } from "../lib/chain";

export default function Prova() {
  return (
    <div className="titulo" data-guia="prova">
      <h1>Prova pública</h1>
      <p>Motor: {EXPLORER ? <a href={`${EXPLORER}/address/${ENGINE}`}><code>{ENGINE}</code></a> : <code>{ENGINE}</code>}</p>
    </div>
  );
}
