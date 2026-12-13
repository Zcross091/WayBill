import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateMinorUnitsByWeights,
  calculateTripSummary,
  computeExpenseBaseBreakdown,
  computeExpenseOriginalShares,
  computeMinimumTransfers,
  isTravelerReferenced,
  parseTravelerNames,
} from './settlement';
import {
  convertMinorUnits,
  createDefaultExchangeRates,
  formatMoney,
  parseAmountToMinor,
} from './format';
import type { Expense, Trip } from '../types/trip';

/**
 * Helper: verifies that applying all suggested transfers brings every traveler
 * strictly to 0 minor units, with strictly positive transfer amounts and no self-transfers.
 */
function assertTransfersSettleExactly(trip: Trip) {
  const summary = calculateTripSummary(trip);

  // Zero-sum invariant across all traveler balances
  const sumBalances = summary.balances.reduce(
    (acc, b) => acc + b.netBalanceMinor,
    0
  );
  assert.equal(sumBalances, 0, 'Sum of net balances must always be exactly 0');

  // Category breakdown must equal total spend
  const sumCategories = summary.categories.reduce(
    (acc, c) => acc + c.totalMinor,
    0
  );
  assert.equal(
    sumCategories,
    summary.totalSpendMinor,
    'Sum of category totals must equal total spend'
  );

  // Applying all transfers must bring every traveler strictly to 0
  const postBalances: Record<string, number> = Object.fromEntries(
    summary.balances.map((b) => [b.travelerId, b.netBalanceMinor])
  );
  for (const transfer of summary.transfers) {
    assert.ok(transfer.amountMinor > 0, 'Transfer amount must be strictly positive');
    assert.notEqual(
      transfer.fromId,
      transfer.toId,
      'Transfer cannot be from a traveler to themselves'
    );
    postBalances[transfer.fromId] += transfer.amountMinor;
    postBalances[transfer.toId] -= transfer.amountMinor;
  }

  for (const [id, finalBal] of Object.entries(postBalances)) {
    assert.equal(
      finalBal,
      0,
      `Traveler ${id} must have 0 balance after applying transfers (got ${finalBal})`
    );
  }

  return summary;
}

test('smallest-unit rounding leaves zero cents unaccounted for on 2-decimal currencies', () => {
  // $10.00 split 3 ways -> 334, 333, 333 cents
  const tenSplitThree: Expense = {
    id: 'e1',
    title: 'Taxi',
    category: 'transit',
    currency: 'USD',
    amountMinor: 1000,
    paidById: 'a',
    participantIds: ['a', 'b', 'c'],
    splitMode: 'equal',
    date: '2026-10-14',
  };
  const shares3 = computeExpenseOriginalShares(tenSplitThree);
  assert.equal(
    Object.values(shares3).reduce((s, v) => s + v, 0),
    1000
  );
  assert.equal(shares3.b, 334);
  assert.equal(shares3.c, 333);
  assert.equal(shares3.a, 333);

  // $0.02 split 5 ways -> two people pay 1 cent, three pay 0 cents; total = 2 cents
  const twoCentsFiveWays: Expense = {
    ...tenSplitThree,
    amountMinor: 2,
    participantIds: ['a', 'b', 'c', 'd', 'e'],
  };
  const shares5 = computeExpenseOriginalShares(twoCentsFiveWays);
  assert.equal(
    Object.values(shares5).reduce((s, v) => s + v, 0),
    2
  );
  assert.equal(
    Object.values(shares5).filter((v) => v === 1).length,
    2
  );
});

test('smallest-unit rounding works natively for zero-decimal currencies like JPY', () => {
  // ¥1,000 split 3 ways -> ¥334, ¥333, ¥333 (whole yen, zero lost)
  const yenExpense: Expense = {
    id: 'e_jpy',
    title: 'Matcha Sweets',
    category: 'meals',
    currency: 'JPY',
    amountMinor: 1000,
    paidById: 'a',
    participantIds: ['a', 'b', 'c'],
    splitMode: 'equal',
    date: '2026-10-15',
  };

  const shares = computeExpenseOriginalShares(yenExpense);
  assert.equal(
    Object.values(shares).reduce((s, v) => s + v, 0),
    1000
  );
  assert.equal(shares.b, 334);
  assert.equal(shares.c, 333);
  assert.equal(shares.a, 333);
  assert.equal(formatMoney(shares.b, 'JPY'), '¥334');
  assert.equal(parseAmountToMinor('1000', 'JPY'), 1000);
  // Fractional yen should be rejected by JPY parser
  assert.equal(parseAmountToMinor('1000.5', 'JPY'), null);
});

test('multi-currency conversion preserves exact base total across equal and exact splits', () => {
  const rates = createDefaultExchangeRates(); // 1 USD = 154 JPY, 0.92 EUR

  // ¥10,000 JPY exact split: Alice ¥3,333, Bob ¥3,333, Carol ¥3,334 -> converted to USD
  const jpyExact: Expense = {
    id: 'e_fx_exact',
    title: 'Sushi Counter',
    category: 'meals',
    currency: 'JPY',
    amountMinor: 10000,
    paidById: 'a',
    participantIds: ['a', 'b', 'c'],
    splitMode: 'exact',
    exactSharesMinor: { a: 3333, b: 3333, c: 3334 },
    date: '2026-10-15',
  };

  const breakdown = computeExpenseBaseBreakdown(jpyExact, 'USD', rates);
  // 10000 / 154 = $64.93506... -> 6494 cents
  assert.equal(breakdown.baseTotalMinor, 6494);
  const sumBaseShares = Object.values(breakdown.baseSharesMinor).reduce(
    (s, v) => s + v,
    0
  );
  assert.equal(
    sumBaseShares,
    breakdown.baseTotalMinor,
    'Sum of converted exact shares must equal converted receipt total without penny drift'
  );

  // Custom per-receipt FX override (e.g. credit card billed 1 EUR = 1.125 USD)
  const eurOverride: Expense = {
    id: 'e_eur_override',
    title: 'Eurostar Tickets',
    category: 'transit',
    currency: 'EUR',
    amountMinor: 10000, // €100.00
    fxRateOverride: 1.125, // $112.50
    paidById: 'b',
    participantIds: ['a', 'b', 'c'],
    splitMode: 'equal',
    date: '2026-10-16',
  };
  const eurBreakdown = computeExpenseBaseBreakdown(eurOverride, 'USD', rates);
  assert.equal(eurBreakdown.baseTotalMinor, 11250);
  assert.equal(
    Object.values(eurBreakdown.baseSharesMinor).reduce((s, v) => s + v, 0),
    11250
  );
});

test('cross-border trip with USD, EUR, GBP, and JPY settles with zero-sum accuracy in any base currency', () => {
  const rates = createDefaultExchangeRates();
  const baseTrip: Trip = {
    id: 'trip_cross_border',
    name: 'London, Paris & Tokyo',
    currency: 'USD',
    exchangeRates: rates,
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
        title: 'London Hotel',
        category: 'lodging',
        currency: 'GBP',
        amountMinor: 31750, // £317.50
        paidById: 'a',
        participantIds: ['a', 'b', 'c', 'd'],
        splitMode: 'equal',
        date: '2026-10-10',
      },
      {
        id: 'e2',
        title: 'Paris Bistro',
        category: 'meals',
        currency: 'EUR',
        amountMinor: 14300, // €143.00
        paidById: 'b',
        participantIds: ['a', 'b', 'c'],
        splitMode: 'equal',
        date: '2026-10-11',
      },
      {
        id: 'e3',
        title: 'Tokyo Narita Express',
        category: 'transit',
        currency: 'JPY',
        amountMinor: 12280, // ¥12,280
        paidById: 'c',
        participantIds: ['b', 'c', 'd'],
        splitMode: 'equal',
        date: '2026-10-12',
      },
      {
        id: 'e4',
        title: 'Flight Deposit',
        category: 'transit',
        currency: 'USD',
        amountMinor: 49999, // $499.99 (odd penny)
        paidById: 'd',
        participantIds: ['a', 'b', 'c', 'd'],
        splitMode: 'equal',
        date: '2026-10-09',
      },
    ],
    settlements: [],
  };

  // Verify exact settlement under USD, EUR, GBP, and JPY as base currency
  for (const baseCurrency of ['USD', 'EUR', 'GBP', 'JPY'] as const) {
    const summary = assertTransfersSettleExactly({
      ...baseTrip,
      currency: baseCurrency,
    });
    assert.equal(summary.usedCurrencies.length, 4);
    assert.ok(summary.transfers.length <= 3);
  }
});

test('editing an expense after a transfer was marked paid adjusts balances and generates refund transfer on overpayment', () => {
  const rates = createDefaultExchangeRates();
  const initialTrip: Trip = {
    id: 'trip_post_settle_edit',
    name: 'Weekend Cabin',
    currency: 'USD',
    exchangeRates: rates,
    createdAt: '2026-10-01',
    travelers: [
      { id: 'a', name: 'Maya', color: '#1D4ED8' },
      { id: 'b', name: 'Noah', color: '#6D28D9' },
    ],
    expenses: [
      {
        id: 'e1',
        title: 'Cabin Rental',
        category: 'lodging',
        currency: 'USD',
        amountMinor: 20000, // $200.00 -> Noah owes Maya $100.00
        paidById: 'a',
        participantIds: ['a', 'b'],
        splitMode: 'equal',
        date: '2026-10-10',
      },
    ],
    // Noah already paid Maya $100.00 to settle up!
    settlements: [
      {
        id: 's1',
        fromId: 'b',
        toId: 'a',
        currency: 'USD',
        amountMinor: 10000,
        date: '2026-10-11',
      },
    ],
  };

  // Before edit: settled
  const before = assertTransfersSettleExactly(initialTrip);
  assert.equal(before.transfers.length, 0);

  // Now Maya edits the cabin receipt down from $200 to $140 (split $70 each)
  // Noah already paid $100 -> Maya now owes Noah a $30 refund!
  const editedLower: Trip = {
    ...initialTrip,
    expenses: [{ ...initialTrip.expenses[0], amountMinor: 14000 }],
  };
  const afterLower = assertTransfersSettleExactly(editedLower);
  assert.equal(afterLower.transfers.length, 1);
  assert.equal(afterLower.transfers[0].fromId, 'a');
  assert.equal(afterLower.transfers[0].toId, 'b');
  assert.equal(afterLower.transfers[0].amountMinor, 3000);
  assert.equal(afterLower.transfers[0].isAdjustment, true);

  // If instead Maya edits the receipt UP from $200 to $260 (split $130 each),
  // Noah already paid $100 -> Noah owes Maya the remaining $30.
  const editedHigher: Trip = {
    ...initialTrip,
    expenses: [{ ...initialTrip.expenses[0], amountMinor: 26000 }],
  };
  const afterHigher = assertTransfersSettleExactly(editedHigher);
  assert.equal(afterHigher.transfers.length, 1);
  assert.equal(afterHigher.transfers[0].fromId, 'b');
  assert.equal(afterHigher.transfers[0].toId, 'a');
  assert.equal(afterHigher.transfers[0].amountMinor, 3000);
});

test('deleting an expense after transfers were marked paid creates refund transfer or resets cleanly', () => {
  const rates = createDefaultExchangeRates();
  const tripWithPaidSettlement: Trip = {
    id: 'trip_post_settle_delete',
    name: 'Road Trip',
    currency: 'USD',
    exchangeRates: rates,
    createdAt: '2026-10-01',
    travelers: [
      { id: 'a', name: 'Maya', color: '#1D4ED8' },
      { id: 'b', name: 'Kenji', color: '#0F766E' },
      { id: 'c', name: 'Noah', color: '#6D28D9' },
    ],
    expenses: [
      {
        id: 'e1',
        title: 'Hotel',
        category: 'lodging',
        currency: 'USD',
        amountMinor: 30000, // $100 each
        paidById: 'a',
        participantIds: ['a', 'b', 'c'],
        splitMode: 'equal',
        date: '2026-10-10',
      },
      {
        id: 'e2',
        title: 'Dinner',
        category: 'meals',
        currency: 'USD',
        amountMinor: 9000, // $30 each
        paidById: 'a',
        participantIds: ['a', 'b', 'c'],
        splitMode: 'equal',
        date: '2026-10-10',
      },
    ],
    // Noah paid Maya his full $130 share
    settlements: [
      {
        id: 's1',
        fromId: 'c',
        toId: 'a',
        currency: 'USD',
        amountMinor: 13000,
        date: '2026-10-11',
      },
    ],
  };

  // Option 1: Delete Dinner while keeping recorded settlement ->
  // Maya owes Noah $30 refund, Kenji owes Maya $100 -> optimal settle: Kenji pays Maya $70 and Noah $30 (2 transfers)
  const keptSettlement: Trip = {
    ...tripWithPaidSettlement,
    expenses: [tripWithPaidSettlement.expenses[0]],
  };
  const summaryKept = assertTransfersSettleExactly(keptSettlement);
  const byIdKept = Object.fromEntries(
    summaryKept.balances.map((b) => [b.travelerId, b.netBalanceMinor])
  );
  assert.equal(byIdKept.c, 3000); // Noah gets back $30
  assert.equal(byIdKept.a, 7000); // Maya still gets back $70
  assert.equal(byIdKept.b, -10000); // Kenji owes $100

  // Option 2: Delete Dinner AND clear recorded settlements ->
  // Clean re-settlement from Hotel alone: Kenji -> Maya $100, Noah -> Maya $100
  const clearedSettlement: Trip = {
    ...keptSettlement,
    settlements: [],
  };
  const summaryCleared = assertTransfersSettleExactly(clearedSettlement);
  assert.equal(summaryCleared.transfers.length, 2);
  assert.equal(summaryCleared.totalUnsettledMinor, 20000);
});

test('minimum transfers solver finds globally optimal count for exact pairs and disjoint zero-sum subgroups', () => {
  // Exact cancelling pairs: A(+50), B(-50), C(+30), D(-30) -> 2 transfers
  const pairs = computeMinimumTransfers([
    { travelerId: 'a', name: 'A', netBalanceMinor: 5000 },
    { travelerId: 'b', name: 'B', netBalanceMinor: -5000 },
    { travelerId: 'c', name: 'C', netBalanceMinor: 3000 },
    { travelerId: 'd', name: 'D', netBalanceMinor: -3000 },
  ]);
  assert.equal(pairs.length, 2);

  // Two disjoint zero-sum subgroups of size 3 -> 6 - 2 = 4 transfers (not 5!)
  const subgroups = computeMinimumTransfers([
    { travelerId: 'a', name: 'A', netBalanceMinor: 1000 },
    { travelerId: 'b', name: 'B', netBalanceMinor: 2000 },
    { travelerId: 'c', name: 'C', netBalanceMinor: -3000 },
    { travelerId: 'd', name: 'D', netBalanceMinor: 1500 },
    { travelerId: 'e', name: 'E', netBalanceMinor: 2500 },
    { travelerId: 'f', name: 'F', netBalanceMinor: -4000 },
  ]);
  assert.equal(subgroups.length, 4);

  // Three disjoint zero-sum subgroups (2 + 3 + 3 = 8 people) -> 8 - 3 = 5 transfers
  const threeGroups = computeMinimumTransfers([
    { travelerId: 'p1', name: 'P1', netBalanceMinor: 4200 },
    { travelerId: 'p2', name: 'P2', netBalanceMinor: -4200 },
    { travelerId: 'p3', name: 'P3', netBalanceMinor: 700 },
    { travelerId: 'p4', name: 'P4', netBalanceMinor: 1100 },
    { travelerId: 'p5', name: 'P5', netBalanceMinor: -1800 },
    { travelerId: 'p6', name: 'P6', netBalanceMinor: 1300 },
    { travelerId: 'p7', name: 'P7', netBalanceMinor: 1900 },
    { travelerId: 'p8', name: 'P8', netBalanceMinor: -3200 },
  ]);
  assert.equal(threeGroups.length, 5);
});

test('minimum transfers solver handles large groups (>12 unpaired) via greedy fallback with exact zero-sum', () => {
  // 16 travelers: 15 debtors with distinct amounts, 1 mega-creditor
  const balances = Array.from({ length: 15 }, (_, i) => ({
    travelerId: `d${i}`,
    name: `Debtor ${i}`,
    netBalanceMinor: -((i + 1) * 137),
  }));
  const totalDebt = balances.reduce((s, b) => s + -b.netBalanceMinor, 0);
  balances.push({
    travelerId: 'creditor',
    name: 'Mega Creditor',
    netBalanceMinor: totalDebt,
  });

  const transfers = computeMinimumTransfers(balances);
  assert.equal(transfers.length, 15);
  assert.equal(
    transfers.reduce((s, t) => s + t.amountMinor, 0),
    totalDebt
  );
});

test('deterministic stress test across 25 multi-currency trips with odd amounts and partial settlements', () => {
  const rates = createDefaultExchangeRates();
  const currencies = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'INR'] as const;
  let seed = 42;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  for (let trial = 0; trial < 25; trial++) {
    const travelerCount = 3 + (trial % 6); // 3..8 travelers
    const travelers = Array.from({ length: travelerCount }, (_, i) => ({
      id: `t_${i}`,
      name: `Friend ${i + 1}`,
      color: '#1D4ED8',
    }));

    const baseCurrency = currencies[trial % currencies.length];
    const expenseCount = 4 + (trial % 8);
    const expenses: Expense[] = [];

    for (let e = 0; e < expenseCount; e++) {
      const expCurrency = currencies[(trial + e) % currencies.length];
      const amountMinor = Math.floor(nextRand() * 25000) + 1; // odd amounts down to 1 minor unit
      const paidById = travelers[Math.floor(nextRand() * travelerCount)].id;
      const participants = travelers
        .filter(() => nextRand() > 0.3)
        .map((t) => t.id);
      if (participants.length === 0) participants.push(paidById);

      expenses.push({
        id: `exp_${e}`,
        title: `Receipt ${e}`,
        category: (['lodging', 'meals', 'transit', 'other'] as const)[e % 4],
        currency: expCurrency,
        amountMinor,
        paidById,
        participantIds: participants,
        splitMode: 'equal',
        date: '2026-10-15',
      });
    }

    const trip: Trip = {
      id: `stress_${trial}`,
      name: `Stress Trip ${trial}`,
      currency: baseCurrency,
      exchangeRates: rates,
      travelers,
      expenses,
      settlements: [],
      createdAt: '2026-10-01',
    };

    const firstPass = assertTransfersSettleExactly(trip);
    assert.ok(firstPass.transfers.length <= travelerCount - 1);

    // Record half the transfers, then delete the first expense and verify zero-sum still holds
    const halfPaid = firstPass.transfers
      .slice(0, Math.ceil(firstPass.transfers.length / 2))
      .map((t, idx) => ({
        id: `s_${idx}`,
        fromId: t.fromId,
        toId: t.toId,
        currency: baseCurrency,
        amountMinor: t.amountMinor,
        date: '2026-10-16',
      }));

    assertTransfersSettleExactly({
      ...trip,
      expenses: trip.expenses.slice(1),
      settlements: halfPaid,
    });
  }
});

test('utility functions handle currency conversion, largest-remainder allocation, and validation edge cases', () => {
  const rates = createDefaultExchangeRates();
  assert.equal(convertMinorUnits(15400, 'JPY', 'USD', rates), 10000);
  assert.equal(convertMinorUnits(10000, 'USD', 'JPY', rates), 15400);
  assert.equal(convertMinorUnits(0, 'EUR', 'USD', rates), 0);

  const alloc = allocateMinorUnitsByWeights(
    100,
    [
      { id: 'a', weight: 1 },
      { id: 'b', weight: 1 },
      { id: 'c', weight: 1 },
    ],
    'a'
  );
  assert.equal(alloc.a + alloc.b + alloc.c, 100);
  assert.equal(alloc.b, 34);

  assert.equal(parseAmountToMinor('124.50', 'USD'), 12450);
  assert.equal(parseAmountToMinor('$42', 'USD'), 4200);
  assert.equal(parseAmountToMinor('0', 'USD'), null);
  assert.equal(parseAmountToMinor('-15', 'USD'), null);
  assert.equal(parseAmountToMinor('abc', 'USD'), null);

  assert.equal(formatMoney(12450, 'USD'), '$124.50');
  assert.equal(formatMoney(-4500, 'USD'), '-$45.00');
  assert.equal(formatMoney(4500, 'USD', { signed: true }), '+$45.00');
  assert.equal(formatMoney(15400, 'JPY'), '¥15,400');

  assert.deepEqual(parseTravelerNames('Maya, Kenji, maya,  Elena \n Noah'), [
    'Maya',
    'Kenji',
    'Elena',
    'Noah',
  ]);
  assert.equal(isTravelerReferenced('a', [], []), false);
});
