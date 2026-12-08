import type {
  CategorySummary,
  CurrencyCode,
  Expense,
  ExpenseCategory,
  PersonBalance,
  RecordedSettlement,
  SettlementTransfer,
  Traveler,
  Trip,
  TripCalculation,
} from '../types/trip';
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  convertMinorUnits,
  createDefaultExchangeRates,
  formatMoney,
} from './format';

/**
 * Deterministic participant ordering for breaking remainder ties:
 * Non-payers first (sorted by ID), payer last so the payer doesn't absorb
 * an extra rounding unit unnecessarily.
 */
function sortParticipantsDeterministically(
  participantIds: string[],
  paidById: string
): string[] {
  return [...participantIds].sort((a, b) => {
    if (a === paidById && b !== paidById) return 1;
    if (b === paidById && a !== paidById) return -1;
    return a.localeCompare(b);
  });
}

/**
 * Distributes an integer `targetTotalMinor` across weighted entries using
 * Hamilton's Largest Remainder Method so that:
 *   1. Every entry receives an exact integer in the smallest currency unit.
 *   2. sum(result) === targetTotalMinor strictly (zero unaccounted cents/yen).
 *   3. Remainder units go to entries with the largest fractional parts,
 *      with deterministic tie-breaking.
 */
export function allocateMinorUnitsByWeights(
  targetTotalMinor: number,
  weights: Array<{ id: string; weight: number }>,
  paidById: string
): Record<string, number> {
  const result: Record<string, number> = {};
  if (weights.length === 0) return result;
  if (targetTotalMinor <= 0) {
    for (const w of weights) result[w.id] = 0;
    return result;
  }

  const totalWeight = weights.reduce((sum, w) => sum + Math.max(0, w.weight), 0);
  if (totalWeight <= 0) {
    for (const w of weights) result[w.id] = 0;
    return result;
  }

  const tieOrder = new Map<string, number>();
  sortParticipantsDeterministically(
    weights.map((w) => w.id),
    paidById
  ).forEach((id, idx) => tieOrder.set(id, idx));

  const items = weights.map((w) => {
    const safeWeight = Math.max(0, w.weight);
    const exact = (safeWeight / totalWeight) * targetTotalMinor;
    const floored = Math.floor(exact);
    return {
      id: w.id,
      floored,
      fraction: exact - floored,
      order: tieOrder.get(w.id) ?? 0,
    };
  });

  let remainder =
    targetTotalMinor - items.reduce((sum, item) => sum + item.floored, 0);

  // Assign remaining smallest units to highest fractional remainders
  const ranked = [...items].sort((a, b) => {
    const fracDiff = b.fraction - a.fraction;
    if (Math.abs(fracDiff) > 1e-12) return fracDiff;
    return a.order - b.order;
  });

  for (const item of items) {
    result[item.id] = item.floored;
  }

  for (let i = 0; i < remainder; i++) {
    const target = ranked[i % ranked.length];
    result[target.id] += 1;
  }

  return result;
}

/**
 * Computes exact integer shares in the receipt's OWN currency (smallest unit).
 * Guarantees sum(shares) === expense.amountMinor with zero unaccounted units.
 */
export function computeExpenseOriginalShares(
  expense: Expense
): Record<string, number> {
  const shares: Record<string, number> = {};
  const uniqueParticipants = Array.from(new Set(expense.participantIds));

  if (uniqueParticipants.length === 0 || expense.amountMinor <= 0) {
    return shares;
  }

  if (expense.splitMode === 'exact' && expense.exactSharesMinor) {
    let assignedTotal = 0;
    for (const id of uniqueParticipants) {
      const value = Math.max(0, Math.round(expense.exactSharesMinor[id] ?? 0));
      shares[id] = value;
      assignedTotal += value;
    }
    if (assignedTotal === expense.amountMinor) {
      return shares;
    }
  }

  return allocateMinorUnitsByWeights(
    expense.amountMinor,
    uniqueParticipants.map((id) => ({ id, weight: 1 })),
    expense.paidById
  );
}

/**
 * Converts a receipt's total and per-person shares into the trip's base currency
 * (exact smallest units), preserving sum(baseShares) === baseTotalMinor ALWAYS.
 */
export function computeExpenseBaseBreakdown(
  expense: Expense,
  baseCurrency: CurrencyCode,
  exchangeRates: Record<CurrencyCode, number>
): {
  baseTotalMinor: number;
  baseSharesMinor: Record<string, number>;
  originalSharesMinor: Record<string, number>;
} {
  const originalSharesMinor = computeExpenseOriginalShares(expense);
  const baseTotalMinor = convertMinorUnits(
    expense.amountMinor,
    expense.currency,
    baseCurrency,
    exchangeRates,
    expense.fxRateOverride
  );

  if (expense.currency === baseCurrency) {
    return {
      baseTotalMinor,
      baseSharesMinor: { ...originalSharesMinor },
      originalSharesMinor,
    };
  }

  const uniqueParticipants = Array.from(new Set(expense.participantIds));
  const weights = uniqueParticipants.map((id) => ({
    id,
    weight:
      expense.splitMode === 'exact'
        ? originalSharesMinor[id] ?? 0
        : 1,
  }));

  const baseSharesMinor = allocateMinorUnitsByWeights(
    baseTotalMinor,
    weights,
    expense.paidById
  );

  return {
    baseTotalMinor,
    baseSharesMinor,
    originalSharesMinor,
  };
}

/**
 * Settles a zero-sum group of balances using greedy largest-debtor to largest-creditor matching.
 * Produces at most (n - 1) transfers for n non-zero entries.
 */
function settleSubsetGreedy(
  entries: Array<{ id: string; name: string; amount: number }>
): SettlementTransfer[] {
  const debtors = entries
    .filter((e) => e.amount < 0)
    .map((e) => ({ ...e, remaining: -e.amount }))
    .sort((a, b) => b.remaining - a.remaining || a.id.localeCompare(b.id));

  const creditors = entries
    .filter((e) => e.amount > 0)
    .map((e) => ({ ...e, remaining: e.amount }))
    .sort((a, b) => b.remaining - a.remaining || a.id.localeCompare(b.id));

  const transfers: SettlementTransfer[] = [];
  let di = 0;
  let ci = 0;

  while (di < debtors.length && ci < creditors.length) {
    const debtor = debtors[di];
    const creditor = creditors[ci];
    const payAmount = Math.min(debtor.remaining, creditor.remaining);

    if (payAmount > 0) {
      transfers.push({
        fromId: debtor.id,
        fromName: debtor.name,
        toId: creditor.id,
        toName: creditor.name,
        amountMinor: payAmount,
      });
      debtor.remaining -= payAmount;
      creditor.remaining -= payAmount;
    }

    if (debtor.remaining === 0) di++;
    if (creditor.remaining === 0) ci++;
  }

  return transfers;
}

/**
 * Computes the minimum number of transfers required to settle all non-zero balances.
 * Step 1: Extract exact 2-person cancelling pairs (provably optimal).
 * Step 2: For remaining <= 12 non-zero participants, use exact bitmask DP to maximize
 *         disjoint zero-sum subsets (true minimum transfer count = n - maxSubsets).
 * Step 3: For > 12 remaining non-zero participants, apply greedy largest-match fallback.
 */
export function computeMinimumTransfers(
  balances: Array<{ travelerId: string; name: string; netBalanceMinor: number }>
): SettlementTransfer[] {
  const active = balances
    .filter((b) => b.netBalanceMinor !== 0)
    .map((b) => ({
      id: b.travelerId,
      name: b.name,
      amount: b.netBalanceMinor,
    }));

  if (active.length <= 1) {
    return [];
  }

  const transfers: SettlementTransfer[] = [];
  const used = new Array<boolean>(active.length).fill(false);

  // Step 1: Extract exact 2-person zero-sum pairs (debtor + creditor === 0)
  for (let i = 0; i < active.length; i++) {
    if (used[i]) continue;
    for (let j = i + 1; j < active.length; j++) {
      if (used[j]) continue;
      if (active[i].amount + active[j].amount === 0) {
        used[i] = true;
        used[j] = true;
        const debtor = active[i].amount < 0 ? active[i] : active[j];
        const creditor = active[i].amount > 0 ? active[i] : active[j];
        transfers.push({
          fromId: debtor.id,
          fromName: debtor.name,
          toId: creditor.id,
          toName: creditor.name,
          amountMinor: creditor.amount,
        });
        break;
      }
    }
  }

  const remaining = active.filter((_, idx) => !used[idx]);
  if (remaining.length === 0) {
    return transfers.sort(
      (a, b) =>
        b.amountMinor - a.amountMinor ||
        a.fromName.localeCompare(b.fromName) ||
        a.toName.localeCompare(b.toName)
    );
  }

  // Step 2: Exact zero-sum subset partition DP when remaining <= 12
  if (remaining.length <= 12) {
    const n = remaining.length;
    const totalMasks = 1 << n;
    const subsetSum = new Int32Array(totalMasks);

    for (let mask = 1; mask < totalMasks; mask++) {
      const lsb = mask & -mask;
      const bit = Math.clz32(lsb) ^ 31;
      subsetSum[mask] = subsetSum[mask ^ lsb] + remaining[bit].amount;
    }

    const dp = new Int8Array(totalMasks);
    const choice = new Int32Array(totalMasks);

    for (let mask = 1; mask < totalMasks; mask++) {
      if (subsetSum[mask] !== 0) continue;
      dp[mask] = 1;
      choice[mask] = mask;

      for (let sub = (mask - 1) & mask; sub > 0; sub = (sub - 1) & mask) {
        if (subsetSum[sub] === 0 && dp[sub] > 0) {
          const comp = mask ^ sub;
          if (dp[comp] > 0 && dp[sub] + dp[comp] > dp[mask]) {
            dp[mask] = dp[sub] + dp[comp];
            choice[mask] = sub;
          }
        }
      }
    }

    const fullMask = totalMasks - 1;
    if (dp[fullMask] > 0) {
      const partitions: number[] = [];
      const stack: number[] = [fullMask];
      while (stack.length > 0) {
        const cur = stack.pop()!;
        const picked = choice[cur];
        if (picked === cur) {
          partitions.push(cur);
        } else {
          stack.push(picked);
          stack.push(cur ^ picked);
        }
      }

      for (const partMask of partitions) {
        const group: Array<{ id: string; name: string; amount: number }> = [];
        for (let i = 0; i < n; i++) {
          if (partMask & (1 << i)) {
            group.push(remaining[i]);
          }
        }
        transfers.push(...settleSubsetGreedy(group));
      }

      return transfers.sort(
        (a, b) =>
          b.amountMinor - a.amountMinor ||
          a.fromName.localeCompare(b.fromName) ||
          a.toName.localeCompare(b.toName)
      );
    }
  }

  // Step 3: Greedy fallback for > 12 unpaired participants
  transfers.push(...settleSubsetGreedy(remaining));
  return transfers.sort(
    (a, b) =>
      b.amountMinor - a.amountMinor ||
      a.fromName.localeCompare(b.fromName) ||
      a.toName.localeCompare(b.toName)
  );
}

/**
 * Full trip calculation in the trip's base currency (exact smallest units):
 * per-person balances, multi-currency conversion, category breakdown, and minimum transfers.
 */
export function calculateTripSummary(trip: Trip): TripCalculation {
  const rates = trip.exchangeRates ?? createDefaultExchangeRates();
  const balanceMap = new Map<string, PersonBalance>();

  for (const traveler of trip.travelers) {
    balanceMap.set(traveler.id, {
      travelerId: traveler.id,
      name: traveler.name,
      color: traveler.color,
      receiptsPaidMinor: 0,
      totalShareMinor: 0,
      settlementsSentMinor: 0,
      settlementsReceivedMinor: 0,
      netBalanceMinor: 0,
      expenseCount: 0,
    });
  }

  const categoryTotals: Record<
    ExpenseCategory,
    { totalMinor: number; count: number }
  > = {
    lodging: { totalMinor: 0, count: 0 },
    meals: { totalMinor: 0, count: 0 },
    transit: { totalMinor: 0, count: 0 },
    other: { totalMinor: 0, count: 0 },
  };

  let totalSpendMinor = 0;
  const usedCurrencySet = new Set<CurrencyCode>();

  for (const expense of trip.expenses) {
    if (expense.amountMinor <= 0) continue;

    const validParticipants = expense.participantIds.filter((id) =>
      balanceMap.has(id)
    );
    if (validParticipants.length === 0 || !balanceMap.has(expense.paidById)) {
      continue;
    }

    usedCurrencySet.add(expense.currency);

    const { baseTotalMinor, baseSharesMinor } = computeExpenseBaseBreakdown(
      { ...expense, participantIds: validParticipants },
      trip.currency,
      rates
    );

    totalSpendMinor += baseTotalMinor;
    categoryTotals[expense.category].totalMinor += baseTotalMinor;
    categoryTotals[expense.category].count += 1;

    const payer = balanceMap.get(expense.paidById)!;
    payer.receiptsPaidMinor += baseTotalMinor;

    for (const [participantId, shareMinor] of Object.entries(baseSharesMinor)) {
      const person = balanceMap.get(participantId);
      if (person) {
        person.totalShareMinor += shareMinor;
        person.expenseCount += 1;
      }
    }
  }

  // Apply recorded settlement payments (converted to trip base currency if needed)
  for (const settlement of trip.settlements) {
    if (settlement.amountMinor <= 0) continue;
    const sender = balanceMap.get(settlement.fromId);
    const receiver = balanceMap.get(settlement.toId);
    if (sender && receiver) {
      const baseAmount = convertMinorUnits(
        settlement.amountMinor,
        settlement.currency,
        trip.currency,
        rates
      );
      sender.settlementsSentMinor += baseAmount;
      receiver.settlementsReceivedMinor += baseAmount;
    }
  }

  const balances: PersonBalance[] = Array.from(balanceMap.values()).map(
    (entry) => ({
      ...entry,
      netBalanceMinor:
        entry.receiptsPaidMinor +
        entry.settlementsSentMinor -
        entry.totalShareMinor -
        entry.settlementsReceivedMinor,
    })
  );

  balances.sort(
    (a, b) => b.netBalanceMinor - a.netBalanceMinor || a.name.localeCompare(b.name)
  );

  const rawTransfers = computeMinimumTransfers(balances);

  // Flag transfers that represent a refund/adjustment due to prior recorded settlements
  // (e.g., if `toId` previously sent a settlement and now has a positive net balance).
  const transfers: SettlementTransfer[] = rawTransfers.map((t) => {
    const recipient = balanceMap.get(t.toId);
    const sender = balanceMap.get(t.fromId);
    const recipientOverpaid =
      recipient &&
      recipient.settlementsSentMinor > 0 &&
      recipient.receiptsPaidMinor - recipient.totalShareMinor < 0;
    const senderOverReceived =
      sender &&
      sender.settlementsReceivedMinor > 0 &&
      sender.receiptsPaidMinor - sender.totalShareMinor > 0;
    return {
      ...t,
      isAdjustment: Boolean(recipientOverpaid || senderOverReceived),
    };
  });

  const totalUnsettledMinor = transfers.reduce(
    (sum, t) => sum + t.amountMinor,
    0
  );

  const categories: CategorySummary[] = CATEGORY_ORDER.map((category) => {
    const info = categoryTotals[category];
    return {
      category,
      label: CATEGORY_LABELS[category],
      totalMinor: info.totalMinor,
      count: info.count,
      percentage:
        totalSpendMinor > 0
          ? Math.round((info.totalMinor / totalSpendMinor) * 100)
          : 0,
    };
  });

  const averagePerPersonMinor =
    trip.travelers.length > 0
      ? Math.round(totalSpendMinor / trip.travelers.length)
      : 0;

  return {
    baseCurrency: trip.currency,
    totalSpendMinor,
    expenseCount: trip.expenses.length,
    averagePerPersonMinor,
    balances,
    transfers,
    categories,
    totalUnsettledMinor,
    usedCurrencies: Array.from(usedCurrencySet),
  };
}

/**
 * Generates a clean plain-text settlement summary ready to paste into a group chat.
 */
export function buildSettlementShareText(
  trip: Trip,
  calc: TripCalculation
): string {
  const lines: string[] = [
    `${trip.name} — Settlement Summary (${trip.currency})`,
    `Total spend: ${formatMoney(calc.totalSpendMinor, trip.currency)} across ${
      calc.expenseCount
    } receipt${calc.expenseCount === 1 ? '' : 's'}`,
    '',
    'Per-person balances:',
  ];

  for (const b of calc.balances) {
    const status =
      b.netBalanceMinor > 0
        ? `gets back ${formatMoney(b.netBalanceMinor, trip.currency)}`
        : b.netBalanceMinor < 0
          ? `owes ${formatMoney(Math.abs(b.netBalanceMinor), trip.currency)}`
          : 'settled';
    lines.push(
      `- ${b.name}: ${status} (paid ${formatMoney(
        b.receiptsPaidMinor,
        trip.currency
      )}, share ${formatMoney(b.totalShareMinor, trip.currency)})`
    );
  }

  lines.push('');
  if (calc.transfers.length === 0) {
    lines.push('Transfers needed: None — everyone is settled.');
  } else {
    lines.push(`Minimum transfers to settle (${calc.transfers.length}):`);
    for (const t of calc.transfers) {
      const note = t.isAdjustment ? ' (post-settlement adjustment)' : '';
      lines.push(
        `- ${t.fromName} pays ${t.toName}: ${formatMoney(
          t.amountMinor,
          trip.currency
        )}${note}`
      );
    }
  }

  return lines.join('\n');
}

export function isTravelerReferenced(
  travelerId: string,
  expenses: Expense[],
  settlements: RecordedSettlement[]
): boolean {
  return (
    expenses.some(
      (e) => e.paidById === travelerId || e.participantIds.includes(travelerId)
    ) ||
    settlements.some((s) => s.fromId === travelerId || s.toId === travelerId)
  );
}

export function parseTravelerNames(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const chunk of raw.split(/[\n,]/)) {
    const trimmed = chunk.trim();
    const key = trimmed.toLowerCase();
    if (trimmed && !seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

export function createTraveler(
  name: string,
  index: number,
  palette: string[]
): Traveler {
  return {
    id: `trv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim(),
    color: palette[index % palette.length],
  };
}
