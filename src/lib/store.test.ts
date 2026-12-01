import { test } from 'node:test';
import assert from 'node:assert/strict';
import { balances, nameKey, canonicalName, type Saved } from './store.ts';

const row = (date: string, contractor: string, rate: number, paid: number): Saved =>
  ({ id: date + contractor, createdAt: 0, date, site: null, contractor, hours: null, rate, paid, due: rate - paid });

test('same contractor in two scripts is one balance', () => {
  const b = balances([row('2026-11-01', 'शर्मा', 700, 200), row('2026-11-02', 'Sharma', 700, 0)]);
  assert.equal(b.length, 1);
  assert.equal(b[0].owed, 1200);
  assert.equal(b[0].since, '2026-11-01');
});

test('back pay settles old dues and resets "since"', () => {
  const b = balances([row('2026-11-01', 'Patil', 700, 0), row('2026-11-02', 'Patil', 700, 1400), row('2026-11-03', 'Patil', 700, 500)]);
  assert.equal(b[0].owed, 200);
  assert.equal(b[0].since, '2026-11-03');
});

test('different names stay apart; new entry reuses stored spelling', () => {
  assert.notEqual(nameKey('Verma'), nameKey('Sharma'));
  assert.equal(canonicalName('Sharma', [row('2026-11-01', 'शर्मा', 700, 0)]), 'शर्मा');
  assert.equal(canonicalName('Yadav', [row('2026-11-01', 'शर्मा', 700, 0)]), 'Yadav');
});
