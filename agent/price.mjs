// Estratégia do agente, sem caixa-preta:
//   taxa mensal = base do agente + risco do sacado + histórico de calotes do sacado
//   adiantamento = face × (1 − taxa mensal × prazo/30)
// Valores em unidades do token (bigint); taxas em pontos-base ao mês.
export const RATING_BPS = { A: 60n, B: 140n, C: 260n };
export const AGENTS = {
  A: { baseBps: 250n, collateralBps: 500n }, // conservador no preço, protege mais
  B: { baseBps: 230n, collateralBps: 300n }, // paga mais, garante menos
};

/**
 * @param shortfallBps parcela (0–10000) das duplicatas passadas do sacado pagas a menos
 * @returns o lance, ou null se não couber nos tetos (o agente fica de fora)
 */
export function price({ face, termDays, rating, shortfallBps = 0n, agent, maxAdvance, maxCollateral }) {
  const risk = RATING_BPS[rating];
  if (risk === undefined || face <= 0n || termDays <= 0n || shortfallBps < 0n || shortfallBps > 10_000n) return null;
  const monthlyBps = agent.baseBps + risk + shortfallBps / 100n; // 100% de calote = +1 ponto ao mês
  const discountBps = (monthlyBps * termDays) / 30n;
  if (discountBps >= 10_000n) return null;
  const advance = face - (face * discountBps) / 10_000n;
  const collateral = (face * agent.collateralBps) / 10_000n;
  if (advance > maxAdvance || collateral > maxCollateral) return null;
  return { advance, collateral, monthlyBps };
}
