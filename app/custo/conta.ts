// Conta aberta do custo, em reais. Espelha contracts/core (taxa 0,35% da face,
// agente fica com 20% do desconto).
export const TAXA_PCT = 0.35;
export const PARTE_AGENTE = 0.2;
/** BCB, SGS 20719 (desconto de duplicatas e recebíveis, PJ): 18,28% a.a. em 10/2026, lido em 24/12/2026. */
export const BCB_AM = (Math.pow(1.1828, 1 / 12) - 1) * 100;

export function conta({ face, dias, adianta, garantia, taxaPct }: { face: number; dias: number; adianta: number; garantia: number; taxaPct: number }) {
  const taxa = (face * taxaPct) / 100;
  const liquido = adianta - taxa;
  const desconto = face - adianta;
  const agente = desconto * PARTE_AGENTE;
  const investidor = face - agente;
  const mensal = (v: number) => (Math.pow(v, 30 / dias) - 1) * 100;
  return {
    taxa, liquido, desconto, agente, investidor, custo: face - liquido,
    custoMes: liquido > 0 ? mensal(face / liquido) : NaN,
    retornoInvestidorMes: adianta > 0 ? mensal(investidor / adianta) : NaN,
    pontos: adianta + Math.min(garantia, face * 0.1) / 2,
  };
}

/** Adiantamento que faria o fornecedor pagar `alvo`% ao mês. */
export const adiantamentoPara = (alvo: number, face: number, dias: number, taxaPct: number) => face / Math.pow(1 + alvo / 100, dias / 30) + (face * taxaPct) / 100;
