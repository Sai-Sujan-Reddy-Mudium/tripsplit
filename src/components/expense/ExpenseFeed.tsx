"use client";

import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Plus,
  Receipt,
  Search,
  Trash2,
} from "lucide-react";
import { formatPaise } from "@/lib/financeEngine";
import { useTripStore } from "@/store/useTripStore";
import type { ExpenseCategory } from "@/types/database";

const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  stay: "Stay",
  food: "Food",
  transport: "Transport",
  activities: "Activities",
  shopping: "Shopping",
  other: "Other",
};

const CATEGORY_BADGE_STYLES: Record<ExpenseCategory, string> = {
  stay: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300",
  food: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  transport: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  activities:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  shopping: "bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-300",
  other: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

export function ExpenseFeed({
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
  const activeMemberId = useTripStore((s) => s.activeMemberId);
  const currentUserId = useTripStore((s) => s.currentUserId);
  const deleteExpense = useTripStore((s) => s.deleteExpense);

  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | "all">(
    "all"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedExpenseId, setExpandedExpenseId] = useState<string | null>(
    null
  );

  const memberNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members) map.set(m.id, m.display_name);
    return map;
  }, [members]);

  const splitsByExpenseId = useMemo(() => {
    const map = new Map<string, typeof expenseSplits>();
    for (const split of expenseSplits) {
      const existing = map.get(split.expense_id);
      if (existing) {
        existing.push(split);
      } else {
        map.set(split.expense_id, [split]);
      }
    }
    return map;
  }, [expenseSplits]);

  const filteredExpenses = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return expenses.filter((expense) => {
      if (categoryFilter !== "all" && expense.category !== categoryFilter) {
        return false;
      }
      if (!query) return true;
      const payer = (
        memberNameMap.get(expense.paid_by_member_id) ?? ""
      ).toLowerCase();
      return (
        expense.title.toLowerCase().includes(query) || payer.includes(query)
      );
    });
  }, [expenses, categoryFilter, searchQuery, memberNameMap]);

  if (!trip) return null;

  const currency = trip.base_currency;

  return (
    <div className="space-y-4">
      {/* Controls & Category Filter */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search expense or payer..."
              aria-label="Search expenses"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] py-2 pr-3 pl-9 text-xs focus:border-teal-600 focus:outline-none sm:text-sm"
            />
          </div>

          {!isTripClosed ? (
            <button
              type="button"
              onClick={onOpenAddExpense}
              className="ts-press inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Log Expense
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              "all",
              "stay",
              "food",
              "transport",
              "activities",
              "shopping",
              "other",
            ] as const
          ).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                categoryFilter === cat
                  ? "bg-teal-700 text-white"
                  : "border border-[var(--border)] bg-[var(--background)] text-slate-600 hover:bg-[var(--surface-muted)] dark:text-slate-300"
              }`}
            >
              {cat === "all" ? "All Categories" : CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {filteredExpenses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-10 text-center">
          <Receipt className="mx-auto h-8 w-8 text-slate-400" />
          <h3 className="mt-3 text-sm font-semibold">
            {expenses.length === 0
              ? "No expenses logged yet"
              : "No matching expenses"}
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {expenses.length === 0
              ? "Add your first shared bill to compute live member balances."
              : "Try clearing the search query or switching category filters."}
          </p>
          {expenses.length === 0 && !isTripClosed ? (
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
        <ul className="space-y-3">
          {filteredExpenses.map((expense) => {
            const payerName =
              memberNameMap.get(expense.paid_by_member_id) ?? "Unknown";
            const splits = splitsByExpenseId.get(expense.id) ?? [];
            const isExpanded = expandedExpenseId === expense.id;
            const canDelete =
              !isTripClosed &&
              (isAdmin ||
                (trip.is_demo &&
                  activeMemberId !== null &&
                  expense.paid_by_member_id === activeMemberId) ||
                (currentUserId !== null &&
                  expense.created_by === currentUserId));

            const formattedDate = new Date(expense.expense_date).toLocaleString(
              "en-IN",
              {
                day: "2-digit",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              }
            );

            return (
              <li
                key={expense.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold sm:text-base">
                        {expense.title}
                      </h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          CATEGORY_BADGE_STYLES[expense.category]
                        }`}
                      >
                        {CATEGORY_LABELS[expense.category]}
                      </span>
                      <span className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        {expense.split_type === "equal" ? "Equal" : "Exact"}
                      </span>
                      {expense.is_fixed_upfront ? (
                        <span className="rounded-full bg-teal-700/10 px-2 py-0.5 text-[11px] font-medium text-teal-700 dark:text-teal-300">
                          Upfront
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Paid by <strong className="text-[var(--foreground)]">{payerName}</strong>{" "}
                      &bull; {formattedDate} &bull; Split across {splits.length}{" "}
                      {splits.length === 1 ? "person" : "people"}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 sm:justify-end">
                    <span className="font-mono text-base font-bold tabular-nums">
                      {formatPaise(expense.amount_paise, currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedExpenseId(isExpanded ? null : expense.id)
                      }
                      aria-label={`Toggle split details for ${expense.title}`}
                      className="rounded-lg border border-[var(--border)] p-1.5 text-slate-600 hover:bg-[var(--surface-muted)] dark:text-slate-300"
                    >
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                    {canDelete ? (
                      <button
                        type="button"
                        onClick={() => void deleteExpense(expense.id)}
                        aria-label={`Delete ${expense.title}`}
                        className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                </div>

                {isExpanded ? (
                  <div className="mt-3 border-t border-[var(--border)] pt-3">
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Beneficiary Shares
                    </p>
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {splits.map((split) => {
                        const name =
                          memberNameMap.get(split.member_id) ?? "Member";
                        const isPayer =
                          split.member_id === expense.paid_by_member_id;
                        return (
                          <li
                            key={split.id}
                            className="flex items-center justify-between rounded-lg bg-[var(--surface-muted)] px-3 py-1.5 text-xs"
                          >
                            <span className="truncate">
                              {name}
                              {isPayer ? (
                                <span className="ml-1.5 text-[10px] font-medium text-teal-700 dark:text-teal-300">
                                  (Payer self-share)
                                </span>
                              ) : null}
                            </span>
                            <span className="font-mono font-semibold">
                              {formatPaise(split.owed_amount_paise, currency)}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
