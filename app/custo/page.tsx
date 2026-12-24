import { adiantamentoPara, BCB_AM, conta, TAXA_PCT } from "./conta";
import { Simulador } from "./simulador";

const R = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const P = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;

export default function Custo() {
  const c = conta({ face: 100_000, dias: 60, adianta: 93_800, garantia: 5_000, taxaPct: TAXA_PCT });
  const semTaxa = conta({ face: 100_000, dias: 60, adianta: 93_800, garantia: 5_000, taxaPct: 0 });
  const preciso = adiantamentoPara(BCB_AM, 100_000, 60, TAXA_PCT);
  const noAlvo = conta({ face: 100_000, dias: 60, adianta: preciso, garantia: 5_000, taxaPct: TAXA_PCT });
  const linhas: [string, string][] = [
    ["Valor de face (60 dias)", R(100_000)], ["Adiantamento do lance vencedor", R(93_800)], ["Garantia travada pelo agente (não é custo)", R(5_000)],
    ["Desconto (face − adiantamento)", R(c.desconto)], ["… do qual vai ao agente (20%)", R(c.agente)], ["Taxa da plataforma (0,35% da face)", R(c.taxa)],
    ["Líquido do fornecedor", R(c.liquido)], ["Custo total", R(c.custo)], ["Custo ao mês", P(c.custoMes)],
  ];
  return (
    <>
      <h1>Quanto custa: {P(c.custoMes)} ao mês. É caro.</h1>
      <p>A média do mercado para desconto de duplicatas é <b>{P(BCB_AM)} ao mês</b> (Banco Central, série 20719, 10/2026). Este preço não compete hoje.</p>
      <table><tbody>{linhas.map(([a, b]) => <tr key={a}><th>{a}</th><td className="n">{b}</td></tr>)}</tbody></table>
      <h2>O que teria de cair para empatar com a média</h2>
      <table><tbody>
        <tr><th>Zerar a nossa taxa</th><td>leva só a {P(semTaxa.custoMes)} ao mês. Não resolve.</td></tr>
        <tr><th>Zerar a parte do agente</th><td>não muda o custo do fornecedor; só redistribui o desconto entre agente e investidor.</td></tr>
        <tr><th>Desconto exigido (é o que resolve)</th><td>de {R(c.desconto)} para {R(100_000 - preciso)}: adiantar {R(preciso)}.</td></tr>
        <tr><th>E o investidor nesse preço?</th><td>receberia {P(noAlvo.retornoInvestidorMes)} ao mês em mUSDG, antes de hedge estimado em cerca de 0,75% ao mês (premissa não verificada). Sobra quase nada.</td></tr>
        <tr><th>Limite da chave do agente</th><td>o teto atual de R$ 95.000 impediria esse lance; o dono teria de subir o teto.</td></tr>
      </tbody></table>
      <h2>Simule</h2>
      <Simulador />
      <h2>Já existe leilão reverso</h2>
      <p>Monkey, Líber e Antecipa Fácil já fazem financiadores competirem pela taxa. <b>Leilão não é a nossa novidade.</b> O que dá para testar aqui e não vimos anunciado por eles:</p>
      <ul>
        <li><b>Primeira perda:</b> quem dá o preço trava garantia, cortada antes de o investidor perder.</li>
        <li><b>Limite executável:</b> a chave do agente não consegue passar do teto; a transação falha.</li>
        <li><b>Prova pública:</b> recusas e cortes ficam em transações que qualquer um confere.</li>
      </ul>
    </>
  );
}
