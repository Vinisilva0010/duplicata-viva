import Link from "next/link";
import { CHAIN_ID, ENGINE, EXPLORER, NETWORK, TOKEN } from "../lib/chain";
import { provas, sessao, type Item } from "../lib/provas";
import { Stamp, Table, Tx } from "../ui";

const Endereco = ({ a }: { a: string }) => (EXPLORER ? <a href={`${EXPLORER}/address/${a}`} target="_blank" rel="noreferrer"><code>{a}</code></a> : <code>{a}</code>);

const MOTIVOS: Record<string, string> = {
  Duplicate: "contrato: duplicata já registrada", WrongState: "contrato: sacado ainda não confirmou", BadSignature: "contrato: assinatura não é do sacado",
  NotFunded: "contrato: financiamento incompleto",
};

const Lista = ({ itens }: { itens: Item[] }) => (
  <Table head={["O que foi tentado", "Resultado", "Detalhe", "Transação"]}>
    {itens.map((p) => (
      <tr key={p.tx}>
        <td><span><b>{p.titulo}</b></span></td>
        <td>{p.resultado === "recusada" ? <Stamp tone="bad">recusado</Stamp> : <Stamp tone="ok">executado</Stamp>}</td>
        <td><span>{MOTIVOS[p.detalhe.replace(/\)$/, "")] ?? p.detalhe.replace(/\)$/, "")}</span></td>
        <td><Tx hash={p.tx} /></td>
      </tr>
    ))}
  </Table>
);

export default function Prova() {
  const itens = provas(), chave = sessao();
  return (
    <>
      <h1>Prova pública</h1>
      <div className="tres" data-guia="prova">
        <section className="titulo">
          <Stamp tone="ok">provado na testnet</Stamp>
          <ul>
            <li>Duplicata repetida é recusada</li><li>Sem sacado, não há lance</li><li>Sacado assina com a própria chave</li>
            <li>Sem financiamento completo, nada sai</li><li>Calote corta a garantia primeiro</li><li>Chave do agente não passa do teto</li>
          </ul>
        </section>
        <section className="titulo">
          <Stamp>simulado</Stamp>
          <ul><li>Token mUSDG (mock)</li><li>Empresas, notas e sacados</li><li>Câmbio R$ 5,00 e hedge</li><li>Pagamento em real</li><li>Nota de risco</li><li>Prazo comprimido no calote</li></ul>
        </section>
        <section className="titulo">
          <Stamp tone="bad">ainda falta</Stamp>
          <ul><li>USDG oficial na testnet (sem saldo)</li><li>Stylus em testnet (ativação pausada)</li><li>Preço competitivo</li><li>Um sacado e um agente reais</li><li>Registradora e parecer jurídico</li><li>Auditoria</li></ul>
        </section>
      </div>
      <div className="titulo">
        <div className="campos"><div><span>Rede</span><b>{NETWORK}</b></div><div><span>Chain ID</span><b>{CHAIN_ID}</b></div></div>
        <p style={{ marginTop: 8 }}>Motor (Solidity, fonte verificada): <Endereco a={ENGINE} /><br />mUSDG (mock): <Endereco a={TOKEN} /></p>
      </div>
      <h2>O que o contrato recusou e executou</h2>
      {itens.length ? <Lista itens={itens} /> : <div className="box">Este motor ainda não tem pacote de prova. Rode <code>scripts/seed.mjs</code>.</div>}
      <h2>Limites da chave do agente</h2>
      <p>Só a função de lance, só um sacado por chave, adiantamento até R$ 95.000, garantia até R$ 5.000, validade de até 48 h, revogável pelo dono.</p>
      {chave ? <><p className="mut">Matriz completa (acima do teto, outro sacado, outro método, expirada, revogada), no {chave.nota}: <code>{chave.motor}</code>.</p><Lista itens={chave.itens} /></> : null}
      <h2>Conferir por conta própria</h2>
      <p>Abra cada transação no explorer, ou rode <code>node scripts/prova-export.mjs</code>: ele relê o estado de cada uma na rede e gera <code>docs/prova/pacote.md</code> e <code>pacote.json</code>.</p>
      <p><Link href="/">← voltar ao quadro</Link></p>
    </>
  );
}
