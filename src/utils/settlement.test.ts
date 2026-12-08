import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateTripSummary,
  computeExpenseShares,
  computeMinimumTransfers,
  isTravelerReferenced,
  parseTravelerNames,
} from './settlement';
import { formatMoney, parseAmountToCents } from './format';
import type { Expense, Trip } from '../types/trip';

test('equal split preserves exact penny sum with remainders', () => {
  const expense: Expense = {
    id: 'e1',
    title: 'Taxi from station',
    category: 'transit',
    amountCents: 1000, // $10.00 split 3 ways -> 334, 333, 333
    paidById: 'a',
    participantIds: ['a', 'b', 'c'],
    splitMode: 'equal',
    date: '2026-10-14',
  };

  const shares = computeExpenseShares(expense);
  const total = Object.values(shares).reduce((s, v) => s + v, 0);
  assert.equal(total, 1000);
  assert.equal(shares.b, 334);
  assert.equal(shares.c, 333);
  assert.equal(shares.a, 333);
});

test('exact split assigns individual shares accurately', () => {
  const expense: Expense = {
    id: 'e2',
    title: 'Izakaya Dinner',
    category: 'meals',
    amountCents: 9500,
    paidById: 'a',
    participantIds: ['a', 'b', 'c'],
    splitMode: 'exact',
    exactSharesCents: { a: 3000, b: 4000, c: 2500 },
    date: '2026-10-15',
  };

  const shares = computeExpenseShares(expense);
  assert.deepEqual(shares, { a: 3000, b: 4000, c: 2500 });
});

test('trip summary maintains zero-sum invariant across partial participants and categories', () => {
  const trip: Trip = {
    id: 't1',
    name: 'Weekend Trip',
    currency: 'USD',
    createdAt: '2026-10-01',
    travelers: [
      { id: 'a', name: 'Maya', color: '#1D4ED8' },
      { id: 'b', name: 'Kenji', color: '#0F766E' },
      { id: 'c', name: 'Elena', color: '#B45309' },
      { id: 'd', name: 'Noah', color: '#6D28D9' },
    ],
    expenses: [
      {
        id: 'e1',
        title: 'Airbnb Cabin',
        category: 'lodging',
        amountCents: 40000,
        paidById: 'a',
        participantIds: ['a', 'b', 'c', 'd'], // 10000 each
        splitMode: 'equal',
        date: '2026-10-10',
      },
      {
        id: 'e2',
        title: 'Ramen Dinner',
        category: 'meals',
        amountCents: 9000,
        paidById: 'b',
        participantIds: ['a', 'b', 'c'], // 3000 each; Noah skipped
        splitMode: 'equal',
        date: '2026-10-10',
      },
      {
        id: 'e3',
        title: 'Airport Train',
        category: 'transit',
        amountCents: 4000,
        paidById: 'c',
        participantIds: ['c', 'd'], // 2000 each
        splitMode: 'equal',
        date: '2026-10-11',
      },
    ],
    settlements: [],
  };

  const summary = calculateTripSummary(trip);
  assert.equal(summary.totalSpendCents, 53000);

  const sumBalances = summary.balances.reduce((acc, b) => acc + b.netBalanceCents, 0);
  assert.equal(sumBalances, 0);

  const byId = Object.fromEntries(summary.balances.map((b) => [b.travelerId, b]));
  // Maya paid 40000, share = 10000 + 3000 = 13000 -> +27000
  assert.equal(byId.a.netBalanceCents, 27000);
  // Kenji paid 9000, share = 10000 + 3000 = 13000 -> -4000
  assert.equal(byId.b.netBalanceCents, -4000);
  // Elena paid 4000, share = 10000 + 3000 + 2000 = 15000 -> -11000
  assert.equal(byId.c.netBalanceCents, -11000);
  // Noah paid 0, share = 10000 + 2000 = 12000 -> -12000
  assert.equal(byId.d.netBalanceCents, -12000);

  // Applying all computed transfers must settle everyone to 0
  const postBalances: Record<string, number> = Object.fromEntries(
    summary.balances.map((b) => [b.travelerId, b.netBalanceCents])
  );
  for (const transfer of summary.transfers) {
    postBalances[transfer.fromId] += transfer.amountCents;
    postBalances[transfer.toId] -= transfer.amountCents;
  }
  for (const val of Object.values(postBalances)) {
    assert.equal(val, 0);
  }
});

test('minimum transfers solver finds optimal disjoint zero-sum subgroups', () => {
  // Two disjoint zero-sum subgroups of size 3:
  // Subgroup 1: A(+10), B(+20), C(-30) -> 2 transfers
  // Subgroup 2: D(+15), E(+25), F(-40) -> 2 transfers
  // Naive greedy could cross-match F(-40) with B(+20)+D(+15)+..., creating 5 transfers.
  // Optimal DP finds 2 subsets -> 6 - 2 = 4 transfers!
  const balances = [
    { travelerId: 'a', name: 'A', netBalanceCents: 1000 },
    { travelerId: 'b', name: 'B', netBalanceCents: 2000 },
    { travelerId: 'c', name: 'C', netBalanceCents: -3000 },
    { travelerId: 'd', name: 'D', netBalanceCents: 1500 },
    { travelerId: 'e', name: 'E', netBalanceCents: 2500 },
    { travelerId: 'f', name: 'F', netBalanceCents: -4000 },
  ];

  const transfers = computeMinimumTransfers(balances);
  assert.equal(transfers.length, 4);

  const ledger: Record<string, number> = Object.fromEntries(
    balances.map((b) => [b.travelerId, b.netBalanceCents])
  );
  for (const t of transfers) {
    assert.ok(t.amountCents > 0);
    ledger[t.fromId] += t.amountCents;
    ledger[t.toId] -= t.amountCents;
  }
  for (const v of Object.values(ledger)) {
    assert.equal(v, 0);
  }
});

test('recording a settlement reduces remaining transfers and balances', () => {
  const trip: Trip = {
    id: 't2',
    name: 'Road Trip',
    currency: 'USD',
    createdAt: '2026-10-01',
    travelers: [
      { id: 'a', name: 'Alex', color: '#1D4ED8' },
      { id: 'b', name: 'Sam', color: '#0F766E' },
    ],
    expenses: [
      {
        id: 'e1',
        title: 'Motel Room',
        category: 'lodging',
        amountCents: 20000,
        paidById: 'a',
        participantIds: ['a', 'b'],
        splitMode: 'equal',
        date: '2026-10-02',
      },
    ],
    settlements: [
      {
        id: 's1',
        fromId: 'b',
        toId: 'a',
        amountCents: 10000,
        date: '2026-10-03',
      },
    ],
  };

  const summary = calculateTripSummary(trip);
  assert.equal(summary.transfers.length, 0);
  assert.equal(summary.totalUnsettledCents, 0);
  assert.equal(summary.balances.every((b) => b.netBalanceCents === 0), true);
});

test('amount parsing, formatting, and traveler utilities handle edge cases', () => {
  assert.equal(parseAmountToCents('124.50'), 12450);
  assert.equal(parseAmountToCents('$42'), 4200);
  assert.equal(parseAmountToCents('0'), null);
  assert.equal(parseAmountToCents('-15'), null);
  assert.equal(parseAmountToCents('abc'), null);

  assert.equal(formatMoney(12450, 'USD'), '$124.50');
  assert.equal(formatMoney(-4500, 'USD'), '-$45.00');
  assert.equal(formatMoney(4500, 'USD', { signed: true }), '+$45.00');
  assert.equal(formatMoney(120000, 'JPY'), '¥1,200');

  assert.deepEqual(parseTravelerNames('Maya, Kenji, maya,  Elena \n Noah'), [
    'Maya',
    'Kenji',
    'Elena',
    'Noah',
  ]);

  assert.equal(isTravelerReferenced('a', [], []), false);
});
