import type {
  CategorySummary,
  Expense,
  ExpenseCategory,
  PersonBalance,
  RecordedSettlement,
  SettlementTransfer,
  Traveler,
  Trip,
  TripCalculation,
} from '../types/trip';
import { CATEGORY_LABELS, CATEGORY_ORDER, formatMoney } from './format';

/**
 * Computes exact integer-cent shares for a single expense.
 * Guarantees sum(shares) === expense.amountCents when participants is non-empty.
 */
export function computeExpenseShares(expense: Expense): Record<string, number> {
  const shares: Record<string, number> = {};
  const uniqueParticipants = Array.from(new Set(expense.participantIds));

  if (uniqueParticipants.length === 0 || expense.amountCents <= 0) {
    return shares;
  }

  if (expense.splitMode === 'exact' && expense.exactSharesCents) {
    let assignedTotal = 0;
    for (const id of uniqueParticipants) {
      const value = Math.max(0, Math.round(expense.exactSharesCents[id] ?? 0));
      shares[id] = value;
      assignedTotal += value;
    }
    // If exact shares match total, return directly.
    if (assignedTotal === expense.amountCents) {
      return shares;
    }
    // If mismatched due to legacy data, fall back to equal split to preserve zero-sum integrity.
  }

  const count = uniqueParticipants.length;
  const base = Math.floor(expense.amountCents / count);
  const remainder = expense.amountCents % count;

  // Deterministic order: non-payers first, payer last so payer doesn't always absorb extra cent unfairly,
  // sorted by ID for complete determinism across renders.
  const ordered = [...uniqueParticipants].sort((a, b) => {
    if (a === expense.paidById && b !== expense.paidById) return 1;
    if (b === expense.paidById && a !== expense.paidById) return -1;
    return a.localeCompare(b);
  });

  ordered.forEach((id, idx) => {
    shares[id] = base + (idx < remainder ? 1 : 0);
  });

  return shares;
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
        amountCents: payAmount,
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
  balances: Array<{ travelerId: string; name: string; netBalanceCents: number }>
): SettlementTransfer[] {
  const active = balances
    .filter((b) => b.netBalanceCents !== 0)
    .map((b) => ({
      id: b.travelerId,
      name: b.name,
      amount: b.netBalanceCents,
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
          amountCents: creditor.amount,
        });
        break;
      }
    }
  }

  const remaining = active.filter((_, idx) => !used[idx]);
  if (remaining.length === 0) {
    return transfers.sort((a, b) => b.amountCents - a.amountCents);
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

    // dp[mask] = maximum number of disjoint zero-sum subsets partitioning mask (0 if impossible)
    const dp = new Int8Array(totalMasks);
    const choice = new Int32Array(totalMasks);

    for (let mask = 1; mask < totalMasks; mask++) {
      if (subsetSum[mask] !== 0) continue;
      dp[mask] = 1;
      choice[mask] = mask;

      // Enumerate proper non-empty submasks of mask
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
          b.amountCents - a.amountCents ||
          a.fromName.localeCompare(b.fromName) ||
          a.toName.localeCompare(b.toName)
      );
    }
  }

  // Step 3: Greedy fallback for > 12 unpaired participants
  transfers.push(...settleSubsetGreedy(remaining));
  return transfers.sort(
    (a, b) =>
      b.amountCents - a.amountCents ||
      a.fromName.localeCompare(b.fromName) ||
      a.toName.localeCompare(b.toName)
  );
}

/**
 * Full trip calculation: per-person balances, category breakdown, and minimum transfers.
 */
export function calculateTripSummary(trip: Trip): TripCalculation {
  const balanceMap = new Map<string, PersonBalance>();

  for (const traveler of trip.travelers) {
    balanceMap.set(traveler.id, {
      travelerId: traveler.id,
      name: traveler.name,
      color: traveler.color,
      receiptsPaidCents: 0,
      totalShareCents: 0,
      settlementsSentCents: 0,
      settlementsReceivedCents: 0,
      netBalanceCents: 0,
      expenseCount: 0,
    });
  }

  const categoryTotals: Record<ExpenseCategory, { totalCents: number; count: number }> = {
    lodging: { totalCents: 0, count: 0 },
    meals: { totalCents: 0, count: 0 },
    transit: { totalCents: 0, count: 0 },
    other: { totalCents: 0, count: 0 },
  };

  let totalSpendCents = 0;

  for (const expense of trip.expenses) {
    if (expense.amountCents <= 0) continue;

    // Filter to currently valid travelers in trip
    const validParticipants = expense.participantIds.filter((id) => balanceMap.has(id));
    if (validParticipants.length === 0 || !balanceMap.has(expense.paidById)) {
      continue;
    }

    totalSpendCents += expense.amountCents;
    categoryTotals[expense.category].totalCents += expense.amountCents;
    categoryTotals[expense.category].count += 1;

    const payer = balanceMap.get(expense.paidById)!;
    payer.receiptsPaidCents += expense.amountCents;

    const shares = computeExpenseShares({
      ...expense,
      participantIds: validParticipants,
    });

    for (const [participantId, shareCents] of Object.entries(shares)) {
      const person = balanceMap.get(participantId);
      if (person) {
        person.totalShareCents += shareCents;
        person.expenseCount += 1;
      }
    }
  }

  // Apply recorded settlement payments
  for (const settlement of trip.settlements) {
    if (settlement.amountCents <= 0) continue;
    const sender = balanceMap.get(settlement.fromId);
    const receiver = balanceMap.get(settlement.toId);
    if (sender && receiver) {
      sender.settlementsSentCents += settlement.amountCents;
      receiver.settlementsReceivedCents += settlement.amountCents;
    }
  }

  const balances: PersonBalance[] = Array.from(balanceMap.values()).map((entry) => ({
    ...entry,
    netBalanceCents:
      entry.receiptsPaidCents +
      entry.settlementsSentCents -
      entry.totalShareCents -
      entry.settlementsReceivedCents,
  }));

  // Sort balances: highest creditor first, then settled, then deepest debtor
  balances.sort(
    (a, b) => b.netBalanceCents - a.netBalanceCents || a.name.localeCompare(b.name)
  );

  const transfers = computeMinimumTransfers(balances);
  const totalUnsettledCents = transfers.reduce((sum, t) => sum + t.amountCents, 0);

  const categories: CategorySummary[] = CATEGORY_ORDER.map((category) => {
    const info = categoryTotals[category];
    return {
      category,
      label: CATEGORY_LABELS[category],
      totalCents: info.totalCents,
      count: info.count,
      percentage:
        totalSpendCents > 0 ? Math.round((info.totalCents / totalSpendCents) * 100) : 0,
    };
  });

  const averagePerPersonCents =
    trip.travelers.length > 0 ? Math.round(totalSpendCents / trip.travelers.length) : 0;

  return {
    totalSpendCents,
    expenseCount: trip.expenses.length,
    averagePerPersonCents,
    balances,
    transfers,
    categories,
    totalUnsettledCents,
  };
}

/**
 * Generates a clean plain-text settlement summary ready to paste into a group chat.
 */
export function buildSettlementShareText(trip: Trip, calc: TripCalculation): string {
  const lines: string[] = [
    `${trip.name} — Settlement Summary`,
    `Total spend: ${formatMoney(calc.totalSpendCents, trip.currency)} across ${calc.expenseCount} receipt${calc.expenseCount === 1 ? '' : 's'}`,
    '',
    'Per-person balances:',
  ];

  for (const b of calc.balances) {
    const status =
      b.netBalanceCents > 0
        ? `gets back ${formatMoney(b.netBalanceCents, trip.currency)}`
        : b.netBalanceCents < 0
          ? `owes ${formatMoney(Math.abs(b.netBalanceCents), trip.currency)}`
          : 'settled';
    lines.push(`- ${b.name}: ${status} (paid ${formatMoney(b.receiptsPaidCents, trip.currency)}, share ${formatMoney(b.totalShareCents, trip.currency)})`);
  }

  lines.push('');
  if (calc.transfers.length === 0) {
    lines.push('Transfers needed: None — everyone is settled.');
  } else {
    lines.push(
      `Minimum transfers to settle (${calc.transfers.length}):`
    );
    for (const t of calc.transfers) {
      lines.push(`- ${t.fromName} pays ${t.toName}: ${formatMoney(t.amountCents, trip.currency)}`);
    }
  }

  return lines.join('\n');
}

/**
 * Checks whether a traveler is referenced by any expense or recorded settlement.
 */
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

/**
 * Validates whether a set of travelers is valid for a new trip.
 */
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

export function createTraveler(name: string, index: number, palette: string[]): Traveler {
  return {
    id: `trv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim(),
    color: palette[index % palette.length],
  };
}
