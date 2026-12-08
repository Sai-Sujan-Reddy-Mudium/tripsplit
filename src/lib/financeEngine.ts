import type {
  Expense,
  ExpenseCategory,
  ExpenseSplit,
  TripMember,
} from "@/types/database";

export type BalanceStatus = "owed" | "owes" | "settled";

export interface SplitShare {
  memberId: string;
  owedAmountPaise: number;
}

export interface ExactSplitValidation {
  isValid: boolean;
  sumPaise: number;
  deltaPaise: number;
  shares: SplitShare[];
}

export interface MemberBalance {
  memberId: string;
  displayName: string;
  totalPaidPaise: number;
  totalConsumedPaise: number;
  netBalancePaise: number;
  status: BalanceStatus;
}

export interface SettlementTransfer {
  fromMemberId: string;
  fromDisplayName: string;
  toMemberId: string;
  toDisplayName: string;
  amountPaise: number;
}

export interface CategorySpend {
  category: ExpenseCategory;
  totalPaise: number;
  percentage: number;
}

export interface DailySpend {
  date: string; // YYYY-MM-DD (UTC)
  totalPaise: number;
}

export interface TripAnalyticsSummary {
  totalSpendPaise: number;
  averagePerMemberPaise: number;
  categoryBreakdown: CategorySpend[];
  dailyTrend: DailySpend[];
  memberBalances: MemberBalance[];
  settlements: SettlementTransfer[];
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "stay",
  "food",
  "transport",
  "activities",
  "shopping",
  "other",
];

function assertSafeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`${label} must be a safe integer, received: ${value}`);
  }
}

function toTimestampMs(value: string | Date, label: string): number {
  const ms = value instanceof Date ? value.getTime() : Date.parse(value);
  if (Number.isNaN(ms)) {
    throw new Error(`Invalid date for ${label}: ${String(value)}`);
  }
  return ms;
}

/**
 * Converts a major currency unit (e.g. Rupees/Dollars) into integer subunits (paise/cents).
 * Never perform floating-point arithmetic after this conversion boundary.
 */
export function toPaise(amountMajor: number): number {
  if (!Number.isFinite(amountMajor)) {
    throw new Error(`Amount must be a finite number, received: ${amountMajor}`);
  }
  // Nudge by tiny epsilon before rounding to neutralize binary float representations like 19.995 * 100
  const scaled = Math.round((amountMajor + Math.sign(amountMajor) * 1e-9) * 100);
  assertSafeInteger(scaled, "amountPaise");
  return scaled;
}

/**
 * Formats integer subunits back to a localized currency string strictly for UI display.
 */
export function formatPaise(
  amountPaise: number,
  currency = "INR",
  locale = "en-IN"
): string {
  assertSafeInteger(amountPaise, "amountPaise");
  const absMajor = Math.abs(amountPaise) / 100;
  const formatted = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(absMajor);
  return amountPaise < 0 ? `-${formatted}` : formatted;
}

/**
 * Determines whether a trip member's attendance window [joined_at, left_at]
 * covers the given expenseDate.
 */
export function isMemberEligibleAtDate(
  member: Pick<TripMember, "joined_at" | "left_at">,
  expenseDate: string | Date
): boolean {
  const expenseMs = toTimestampMs(expenseDate, "expenseDate");
  const joinedMs = toTimestampMs(member.joined_at, "member.joined_at");
  const leftMs =
    member.left_at !== null
      ? toTimestampMs(member.left_at, "member.left_at")
      : null;

  return expenseMs >= joinedMs && (leftMs === null || expenseMs <= leftMs);
}

export interface EligibilityOptions {
  isFixedUpfront?: boolean;
  /**
   * Optional explicit member IDs forced eligible (e.g., Admin overriding temporal defaults).
   */
  overrideIncludeMemberIds?: string[];
  /**
   * Optional explicit member IDs excluded by user selection.
   */
  overrideExcludeMemberIds?: string[];
}

/**
 * Filters trip members who are eligible for an expense at `expenseDate`.
 * - Standard expenses: `joined_at <= expenseDate` and (`left_at` is null or `left_at >= expenseDate`).
 * - Upfront fixed expenses (`isFixedUpfront: true`): all current trip members are eligible by default.
 * - Admin overrides can explicitly include or exclude specific member IDs.
 */
export function getEligibleMembers(
  members: TripMember[],
  expenseDate: string | Date,
  options: EligibilityOptions = {}
): TripMember[] {
  const {
    isFixedUpfront = false,
    overrideIncludeMemberIds = [],
    overrideExcludeMemberIds = [],
  } = options;

  const includeSet = new Set(overrideIncludeMemberIds);
  const excludeSet = new Set(overrideExcludeMemberIds);

  return members.filter((member) => {
    if (excludeSet.has(member.id)) {
      return false;
    }
    if (includeSet.has(member.id)) {
      return true;
    }
    if (isFixedUpfront) {
      return true;
    }
    return isMemberEligibleAtDate(member, expenseDate);
  });
}

/**
 * Splits `totalPaise` equally across unique `beneficiaryMemberIds` with deterministic
 * remainder distribution: sorted ascending by `memberId`, first `totalPaise % N`
 * members receive +1 paisa so the sum always equals `totalPaise` exactly.
 */
export function calculateEqualSplit(
  totalPaise: number,
  beneficiaryMemberIds: string[]
): SplitShare[] {
  assertSafeInteger(totalPaise, "totalPaise");
  if (totalPaise <= 0) {
    throw new Error(`totalPaise must be greater than 0, received: ${totalPaise}`);
  }

  const uniqueSortedIds = Array.from(new Set(beneficiaryMemberIds)).sort((a, b) =>
    a < b ? -1 : a > b ? 1 : 0
  );

  if (uniqueSortedIds.length === 0) {
    throw new Error("At least one beneficiary member is required for an equal split.");
  }

  const count = uniqueSortedIds.length;
  const baseShare = Math.floor(totalPaise / count);
  const remainder = totalPaise % count;

  return uniqueSortedIds.map((memberId, index) => ({
    memberId,
    owedAmountPaise: baseShare + (index < remainder ? 1 : 0),
  }));
}

/**
 * Validates exact split entries against `totalPaise`.
 */
export function validateExactSplits(
  totalPaise: number,
  entries: ReadonlyArray<{ memberId: string; amountPaise: number }>
): ExactSplitValidation {
  assertSafeInteger(totalPaise, "totalPaise");
  if (totalPaise <= 0) {
    throw new Error(`totalPaise must be greater than 0, received: ${totalPaise}`);
  }

  const seen = new Set<string>();
  let sumPaise = 0;
  const shares: SplitShare[] = [];

  for (const entry of entries) {
    if (seen.has(entry.memberId)) {
      throw new Error(`Duplicate memberId in exact split: ${entry.memberId}`);
    }
    seen.add(entry.memberId);
    assertSafeInteger(entry.amountPaise, `amountPaise(${entry.memberId})`);
    if (entry.amountPaise < 0) {
      throw new Error(
        `Exact split amount cannot be negative for ${entry.memberId}: ${entry.amountPaise}`
      );
    }
    sumPaise += entry.amountPaise;
    shares.push({
      memberId: entry.memberId,
      owedAmountPaise: entry.amountPaise,
    });
  }

  const deltaPaise = totalPaise - sumPaise;
  return {
    isValid: shares.length > 0 && deltaPaise === 0,
    sumPaise,
    deltaPaise,
    shares,
  };
}

/**
 * Computes live paid, consumed, and net balances for each trip member.
 * Positive net balance => member is owed money.
 * Negative net balance => member owes money.
 * Zero net balance => settled.
 *
 * Self-inclusion rule: if the payer is included in `expense_splits`, their
 * `owed_amount_paise` adds to `totalConsumedPaise` while `amount_paise` adds to
 * `totalPaidPaise`, accurately reflecting consumption without ever creating
 * self-debt.
 */
export function calculateMemberBalances(
  members: ReadonlyArray<Pick<TripMember, "id" | "display_name">>,
  expenses: ReadonlyArray<Pick<Expense, "id" | "amount_paise" | "paid_by_member_id">>,
  splits: ReadonlyArray<Pick<ExpenseSplit, "expense_id" | "member_id" | "owed_amount_paise">>
): MemberBalance[] {
  const paidMap = new Map<string, number>();
  const consumedMap = new Map<string, number>();

  for (const member of members) {
    paidMap.set(member.id, 0);
    consumedMap.set(member.id, 0);
  }

  for (const expense of expenses) {
    assertSafeInteger(expense.amount_paise, `expense.amount_paise(${expense.id})`);
    const prev = paidMap.get(expense.paid_by_member_id) ?? 0;
    paidMap.set(expense.paid_by_member_id, prev + expense.amount_paise);
  }

  for (const split of splits) {
    assertSafeInteger(
      split.owed_amount_paise,
      `split.owed_amount_paise(${split.expense_id}:${split.member_id})`
    );
    const prev = consumedMap.get(split.member_id) ?? 0;
    consumedMap.set(split.member_id, prev + split.owed_amount_paise);
  }

  return members.map((member) => {
    const totalPaidPaise = paidMap.get(member.id) ?? 0;
    const totalConsumedPaise = consumedMap.get(member.id) ?? 0;
    const netBalancePaise = totalPaidPaise - totalConsumedPaise;

    const status: BalanceStatus =
      netBalancePaise > 0 ? "owed" : netBalancePaise < 0 ? "owes" : "settled";

    return {
      memberId: member.id,
      displayName: member.display_name,
      totalPaidPaise,
      totalConsumedPaise,
      netBalancePaise,
      status,
    };
  });
}

interface ActiveParty {
  memberId: string;
  displayName: string;
  remainingPaise: number;
}

function pickLargestParty(parties: ActiveParty[]): ActiveParty {
  let best = parties[0];
  for (let i = 1; i < parties.length; i += 1) {
    const candidate = parties[i];
    if (
      candidate.remainingPaise > best.remainingPaise ||
      (candidate.remainingPaise === best.remainingPaise &&
        candidate.memberId < best.memberId)
    ) {
      best = candidate;
    }
  }
  return best;
}

/**
 * Greedy Min-Cash-Flow debt simplification.
 * Resolves circular debts (e.g. A -> B -> C -> A) into 0 transfers and guarantees
 * at most M - 1 peer-to-peer transfers across M non-settled members.
 */
export function simplifyDebts(
  balances: ReadonlyArray<MemberBalance>
): SettlementTransfer[] {
  const debtors: ActiveParty[] = [];
  const creditors: ActiveParty[] = [];

  for (const balance of balances) {
    assertSafeInteger(balance.netBalancePaise, `netBalance(${balance.memberId})`);
    if (balance.netBalancePaise < 0) {
      debtors.push({
        memberId: balance.memberId,
        displayName: balance.displayName,
        remainingPaise: -balance.netBalancePaise,
      });
    } else if (balance.netBalancePaise > 0) {
      creditors.push({
        memberId: balance.memberId,
        displayName: balance.displayName,
        remainingPaise: balance.netBalancePaise,
      });
    }
  }

  const totalDebt = debtors.reduce((acc, d) => acc + d.remainingPaise, 0);
  const totalCredit = creditors.reduce((acc, c) => acc + c.remainingPaise, 0);
  if (totalDebt !== totalCredit) {
    throw new Error(
      `Unbalanced ledger: total debt (${totalDebt}) does not equal total credit (${totalCredit}).`
    );
  }

  const transfers: SettlementTransfer[] = [];

  while (debtors.length > 0 && creditors.length > 0) {
    const largestDebtor = pickLargestParty(debtors);
    const largestCreditor = pickLargestParty(creditors);

    const transferPaise = Math.min(
      largestDebtor.remainingPaise,
      largestCreditor.remainingPaise
    );

    transfers.push({
      fromMemberId: largestDebtor.memberId,
      fromDisplayName: largestDebtor.displayName,
      toMemberId: largestCreditor.memberId,
      toDisplayName: largestCreditor.displayName,
      amountPaise: transferPaise,
    });

    largestDebtor.remainingPaise -= transferPaise;
    largestCreditor.remainingPaise -= transferPaise;

    if (largestDebtor.remainingPaise === 0) {
      const idx = debtors.indexOf(largestDebtor);
      debtors.splice(idx, 1);
    }
    if (largestCreditor.remainingPaise === 0) {
      const idx = creditors.indexOf(largestCreditor);
      creditors.splice(idx, 1);
    }
  }

  return transfers;
}

/**
 * Computes end-of-trip KPIs, category breakdown, daily spend trend, live member
 * balances, and minimized settlement transfers in a single deterministic pass.
 */
export function computeTripAnalytics(
  members: ReadonlyArray<Pick<TripMember, "id" | "display_name">>,
  expenses: ReadonlyArray<
    Pick<Expense, "id" | "amount_paise" | "category" | "expense_date" | "paid_by_member_id">
  >,
  splits: ReadonlyArray<Pick<ExpenseSplit, "expense_id" | "member_id" | "owed_amount_paise">>
): TripAnalyticsSummary {
  let totalSpendPaise = 0;
  const categoryTotals = new Map<ExpenseCategory, number>();
  const dailyTotals = new Map<string, number>();

  for (const cat of EXPENSE_CATEGORIES) {
    categoryTotals.set(cat, 0);
  }

  for (const expense of expenses) {
    assertSafeInteger(expense.amount_paise, `expense.amount_paise(${expense.id})`);
    totalSpendPaise += expense.amount_paise;

    const prevCat = categoryTotals.get(expense.category) ?? 0;
    categoryTotals.set(expense.category, prevCat + expense.amount_paise);

    const dayKey = new Date(toTimestampMs(expense.expense_date, "expense.expense_date"))
      .toISOString()
      .slice(0, 10);
    const prevDay = dailyTotals.get(dayKey) ?? 0;
    dailyTotals.set(dayKey, prevDay + expense.amount_paise);
  }

  const averagePerMemberPaise =
    members.length > 0 ? Math.round(totalSpendPaise / members.length) : 0;

  const categoryBreakdown: CategorySpend[] = EXPENSE_CATEGORIES.map((category) => {
    const totalPaise = categoryTotals.get(category) ?? 0;
    const percentage =
      totalSpendPaise > 0
        ? Math.round((totalPaise / totalSpendPaise) * 1000) / 10
        : 0;
    return { category, totalPaise, percentage };
  });

  const dailyTrend: DailySpend[] = Array.from(dailyTotals.entries())
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([date, totalPaise]) => ({ date, totalPaise }));

  const memberBalances = calculateMemberBalances(members, expenses, splits);
  const settlements = simplifyDebts(memberBalances);

  return {
    totalSpendPaise,
    averagePerMemberPaise,
    categoryBreakdown,
    dailyTrend,
    memberBalances,
    settlements,
  };
}
