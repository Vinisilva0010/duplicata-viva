import test from "node:test";
import assert from "node:assert/strict";
import { price, AGENTS, RATING_BPS } from "./price.mjs";

const face = 100_000n;
const caps = { maxAdvance: 95_000n, maxCollateral: 5_000n };
const base = { face, termDays: 60n, rating: "A", ...caps };

test("reproduz os lances do exemplo do plano", () => {
  assert.deepEqual(price({ ...base, agent: AGENTS.A }), { advance: 93_800n, collateral: 5_000n, monthlyBps: 310n });
  assert.deepEqual(price({ ...base, agent: AGENTS.B }), { advance: 94_200n, collateral: 3_000n, monthlyBps: 290n });
});

test("histórico de calote baixa o adiantamento", () => {
  assert.equal(price({ ...base, agent: AGENTS.A, shortfallBps: 5_000n }).advance, 92_800n);
});

test("nunca propõe acima do teto", () => {
  for (const faceN of [1n, 1_000n, 100_000n, 10n ** 7n, 10n ** 14n])
    for (const termDays of [1n, 10n, 60n, 365n])
      for (const rating of Object.keys(RATING_BPS))
        for (const agent of Object.values(AGENTS)) {
          const bid = price({ face: faceN, termDays, rating, agent, ...caps });
          if (bid) assert.ok(bid.advance <= caps.maxAdvance && bid.collateral <= caps.maxCollateral);
        }
  assert.equal(price({ ...base, face: 200_000n, agent: AGENTS.A }), null);
});
