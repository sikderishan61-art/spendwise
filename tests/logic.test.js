const test = require('node:test');
const assert = require('node:assert');
const L = require('../js/logic.js');
const e = (date, amount, category = 'Food', note = '') => ({ date, amount, category, note });

test('totals and months', () => {
  assert.strictEqual(L.sum([e('2026-01-01', 0.1), e('2026-01-02', 0.2)]), 0.3);
  assert.strictEqual(L.shiftMonth('2026-01', -1), '2025-12');
  assert.strictEqual(L.daysIn('2028-02'), 29);
  assert.strictEqual(L.daysElapsed('2026-11', '2026-12-22'), 30);
  assert.strictEqual(L.daysElapsed('2026-12', '2026-12-22'), 22);
});
test('insights compare the same days', () => {
  const list = [e('2026-11-05', 100), e('2026-11-28', 900), e('2026-12-05', 150)];
  const out = L.insights(list, '2026-12', 1000, '2026-12-10', String).join(' ');
  assert.match(out, /50% higher/);
  assert.match(out, /within your budget/);
});
test('CSV is escaped', () => {
  assert.match(L.toCSV([e('2026-01-01', 5, 'Food', '=1+1 "x"')]), /"'=1\+1 ""x"""/);
});
