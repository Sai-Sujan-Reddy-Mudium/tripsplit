"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Lock,
  Plus,
  RotateCcw,
  Scale,
} from "lucide-react";
import {
  computeTripAnalytics,
  formatPaise,
  toPaise,
} from "@/lib/financeEngine";
import { useTripStore } from "@/store/useTripStore";
import type { ExpenseCategory } from "@/types/database";

const CATEGORY_META: Record<
  ExpenseCategory,
  { label: string; color: string }
> = {
  stay: { label: "Stay", color: "#4f46e5" },
  food: { label: "Food", color: "#d97706" },
  transport: { label: "Transport", color: "#0284c7" },
  activities: { label: "Activities", color: "#059669" },
  shopping: { label: "Shopping", color: "#db2777" },
  other: { label: "Other", color: "#64748b" },
};

function formatShortDay(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  });
}

export function SettlementAnalyticsDashboard({
  isAdmin,
  isTripClosed,
  onOpenAddExpense,
}: {
  isAdmin: boolean;
  isTripClosed: boolean;
  onOpenAddExpense: () => void;
}) {
  const trip = useTripStore((s) => s.trip);
  const members = useTripStore((s) => s.members);
  const expenses = useTripStore((s) => s.expenses);
  const expenseSplits = useTripStore((s) => s.expenseSplits);
  const isMutating = useTripStore((s) => s.isMutating);
  const updateTripStatus = useTripStore((s) => s.updateTripStatus);
  const pushToast = useTripStore((s) => s.pushToast);

  const [chartsMounted, setChartsMounted] = useState(false);
  const [confirmingClose, setConfirmingClose] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  useEffect(() => {
    setChartsMounted(true);
  }, []);

  const analytics = useMemo(
    () => computeTripAnalytics(members, expenses, expenseSplits),
    [members, expenses, expenseSplits]
  );

  if (!trip) return null;

  const currency = trip.base_currency;

  const categoryChartData = analytics.categoryBreakdown
    .filter((c) => c.totalPaise > 0)
    .map((c) => ({
      category: c.category,
      name: CATEGORY_META[c.category].label,
      color: CATEGORY_META[c.category].color,
      value: c.totalPaise / 100,
      totalPaise: c.totalPaise,
      percentage: c.percentage,
    }));

  const dailyChartData = analytics.dailyTrend.map((d) => ({
    date: d.date,
    label: formatShortDay(d.date),
    amount: d.totalPaise / 100,
    totalPaise: d.totalPaise,
  }));

  const paidVsConsumedData = analytics.memberBalances.map((b) => ({
    name: b.displayName.split(" ")[0] || b.displayName,
    fullName: b.displayName,
    paid: b.totalPaidPaise / 100,
    consumed: b.totalConsumedPaise / 100,
  }));

  const formatTooltipCurrency = (raw: unknown) => {
    const numeric = Number(raw ?? 0);
    if (!Number.isFinite(numeric)) return formatPaise(0, currency);
    return formatPaise(toPaise(numeric), currency);
  };

  const handleCopySummary = async () => {
    const lines: string[] = [
      `${trip.name} (${trip.origin} -> ${trip.destination})`,
      `Total Trip Spend: ${formatPaise(analytics.totalSpendPaise, currency)}`,
      `Average Per Member: ${formatPaise(
        analytics.averagePerMemberPaise,
        currency
      )}`,
      "",
      "Minimized Settlement Plan:",
    ];

    if (analytics.settlements.length === 0) {
      lines.push("All balances are settled (0 transfers required).");
    } else {
      analytics.settlements.forEach((transfer, idx) => {
        lines.push(
          `${idx + 1}. ${transfer.fromDisplayName} pays ${
            transfer.toDisplayName
          } ${formatPaise(transfer.amountPaise, currency)}`
        );
      });
    }

    const summaryText = lines.join("\n");
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopiedSummary(true);
      pushToast({
        kind: "success",
        title: "Settlement summary copied",
        description: `${analytics.settlements.length} transfer(s) ready to share.`,
      });
      window.setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      pushToast({
        kind: "info",
        title: "Settlement Summary",
        description: summaryText,
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Trip Closure / Status Banner */}
      <section
        className={`rounded-2xl border p-5 ${
          isTripClosed
            ? "border-slate-300 bg-slate-100/80 dark:border-slate-700 dark:bg-slate-900/70"
            : "border-[var(--border)] bg-[var(--surface)]"
        }`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {isTripClosed ? (
                <Lock className="h-4 w-4 text-slate-700 dark:text-slate-300" />
              ) : (
                <Scale className="h-4 w-4 text-teal-700 dark:text-teal-300" />
              )}
              <h2 className="text-base font-bold">
                {isTripClosed
                  ? "Trip Closed — Final Analytics & Settlement"
                  : "Live Settlement Preview & Analytics"}
              </h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {isTripClosed
                ? "Route stops, member attendance, and expenses are locked for final reconciliation."
                : "Close the trip when travel ends to lock edits and finalize peer-to-peer settlements."}
            </p>
          </div>

          {isAdmin ? (
            <div className="flex flex-wrap items-center gap-2">
              {isTripClosed ? (
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => void updateTripStatus("active")}
                  className="ts-press inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--surface-muted)] disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reopen Trip
                </button>
              ) : confirmingClose ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={async () => {
                      await updateTripStatus("closed");
                      setConfirmingClose(false);
                    }}
                    className="ts-press rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                  >
                    Confirm Close &amp; Lock
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingClose(false)}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-medium"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingClose(true)}
                  className="ts-press inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-teal-700 dark:hover:bg-teal-800"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Close Trip
                </button>
              )}
            </div>
          ) : null}
        </div>
      </section>

      {/* Empty State if no expenses */}
      {expenses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-10 text-center">
          <Scale className="mx-auto h-8 w-8 text-slate-400" />
          <h3 className="mt-3 text-sm font-semibold">
            No expenses to analyze yet
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Log shared trip expenses to generate category breakdowns, daily
            spend trends, and minimized settlement transfers.
          </p>
          {!isTripClosed ? (
            <button
              type="button"
              onClick={onOpenAddExpense}
              className="ts-press mt-4 inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Log First Expense
            </button>
          ) : null}
        </div>
      ) : (
        <>
          {/* Summary KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Trip Spend
              </p>
              <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums">
                {formatPaise(analytics.totalSpendPaise, currency)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Across {expenses.length} recorded{" "}
                {expenses.length === 1 ? "expense" : "expenses"}
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Average Per-Person Spend
              </p>
              <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums">
                {formatPaise(analytics.averagePerMemberPaise, currency)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Normalized across {members.length}{" "}
                {members.length === 1 ? "traveler" : "travelers"}
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Minimized Transfers
              </p>
              <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums">
                {analytics.settlements.length}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Greedy min-cash-flow (at most {Math.max(0, members.length - 1)})
              </p>
            </div>
          </div>

          {/* Minimized Settlement Plan Card */}
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex flex-col gap-3 border-b border-[var(--border)] pb-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-semibold sm:text-base">
                  Minimized Settlement Plan
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Circular debts cancelled deterministically in integer paise.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopySummary}
                className="ts-press inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                {copiedSummary ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copied Summary
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Settlement Summary
                  </>
                )}
              </button>
            </div>

            {analytics.settlements.length === 0 ? (
              <div className="flex items-center gap-3 py-6 text-sm text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <span>
                  Everyone is completely settled — 0 peer-to-peer transfers
                  required.
                </span>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-[var(--border)]">
                {analytics.settlements.map((transfer, idx) => (
                  <li
                    key={`${transfer.fromMemberId}-${transfer.toMemberId}`}
                    className="flex flex-col gap-2 py-3 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--surface-muted)] font-mono text-xs font-semibold">
                        {idx + 1}
                      </span>
                      <span className="font-semibold text-rose-700 dark:text-rose-300">
                        {transfer.fromDisplayName}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                        pays
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                        {transfer.toDisplayName}
                      </span>
                    </div>
                    <span className="font-mono text-base font-bold tabular-nums">
                      {formatPaise(transfer.amountPaise, currency)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Charts Grid */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Category Breakdown Donut */}
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <h3 className="text-sm font-semibold">Category Breakdown</h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Share of total spend across trip categories
              </p>
              <div className="mt-4 h-64 w-full min-w-0">
                {chartsMounted ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryChartData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={56}
                        outerRadius={88}
                        paddingAngle={2}
                        isAnimationActive={false}
                      >
                        {categoryChartData.map((entry) => (
                          <Cell key={entry.category} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={formatTooltipCurrency} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full w-full animate-pulse rounded-xl bg-[var(--surface-muted)]" />
                )}
              </div>
              <ul className="mt-3 grid grid-cols-2 gap-2 border-t border-[var(--border)] pt-3 text-xs">
                {categoryChartData.map((cat) => (
                  <li
                    key={cat.category}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.name}
                    </span>
                    <span className="font-mono font-medium tabular-nums">
                      {cat.percentage}%
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Day-Wise Spending Trend */}
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <h3 className="text-sm font-semibold">Day-Wise Spending Trend</h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Total trip spending grouped by expense date
              </p>
              <div className="mt-4 h-72 w-full min-w-0">
                {chartsMounted ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={dailyChartData}
                      margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                      <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip formatter={formatTooltipCurrency} />
                      <Bar
                        dataKey="amount"
                        name="Daily Spend"
                        fill="#0f766e"
                        radius={[6, 6, 0, 0]}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full w-full animate-pulse rounded-xl bg-[var(--surface-muted)]" />
                )}
              </div>
            </section>
          </div>

          {/* Paid vs. Consumed Comparison */}
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h3 className="text-sm font-semibold">
              Paid vs. Consumed Share by Member
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Comparing out-of-pocket payments against actual split consumption
            </p>
            <div className="mt-4 h-72 w-full min-w-0">
              {chartsMounted ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={paidVsConsumedData}
                    margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip formatter={formatTooltipCurrency} />
                    <Legend />
                    <Bar
                      dataKey="paid"
                      name="Paid Out-of-Pocket"
                      fill="#059669"
                      radius={[6, 6, 0, 0]}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="consumed"
                      name="Consumed Share"
                      fill="#6366f1"
                      radius={[6, 6, 0, 0]}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full w-full animate-pulse rounded-xl bg-[var(--surface-muted)]" />
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
