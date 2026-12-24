import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulate } from '../sim/run.js';
import { STRATEGIES, PROBES } from '../sim/strategies.js';

test('200 runs per strategy: nobody always wins, careful play does not go broke early', () => {
  const r = simulate(STRATEGIES, 200);
  for (const [name, row] of Object.entries(r)) {
    assert.ok(row['win %'] < 100, `${name} always reaches the target`);
    assert.ok(row['best %'] < 100, `${name} always comes first`);
  }
  assert.ok(r.cautious['early %'] <= 2);
  assert.ok(r.risky['best %'] >= 5, 'risk must pay off sometimes');
});

test('both core decisions matter: judging each case beats every fixed habit', () => {
  const { smart, alwaysBeta, neverBeta, alwaysSell, neverSell, freelanceOnly } = PROBES;
  const r = simulate({ smart, alwaysBeta, neverBeta, alwaysSell, neverSell, freelanceOnly }, 200);
  for (const habit of ['alwaysBeta', 'neverBeta', 'alwaysSell', 'neverSell', 'freelanceOnly']) {
    assert.ok(r.smart.median > r[habit].median, `${habit} is not worse than judging each case`);
  }
});
