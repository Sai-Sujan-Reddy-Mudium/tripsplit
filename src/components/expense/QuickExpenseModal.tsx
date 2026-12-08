"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, CheckSquare, ShieldAlert, X } from "lucide-react";
import {
  calculateEqualSplit,
  formatPaise,
  getEligibleMembers,
  isMemberEligibleAtDate,
  toPaise,
  validateExactSplits,
} from "@/lib/financeEngine";
import { useTripStore } from "@/store/useTripStore";
import type { ExpenseCategory, SplitType, TripMember } from "@/types/database";

const CATEGORIES: Array<{ value: ExpenseCategory; label: string }> = [
  { value: "stay", label: "Stay" },
  { value: "food", label: "Food & Dining" },
  { value: "transport", label: "Transport" },
  { value: "activities", label: "Activities" },
  { value: "shopping", label: "Shopping" },
  { value: "other", label: "Other" },
];

function getDefaultExpenseDatetimeLocal(
  startDate: string,
  endDate: string
): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
    now.getDate()
  )}`;

  if (todayStr < startDate) return `${startDate}T12:00`;
  if (todayStr > endDate) return `${endDate}T12:00`;
  return `${todayStr}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

function getTemporalExclusionReason(
  member: TripMember,
  expenseDateIso: string
): string | null {
  const expenseMs = Date.parse(expenseDateIso);
  const joinedMs = Date.parse(member.joined_at);
  const leftMs = member.left_at ? Date.parse(member.left_at) : null;

  if (Number.isNaN(expenseMs) || Number.isNaN(joinedMs)) return null;
  if (expenseMs < joinedMs) {
    return `Joined ${new Date(member.joined_at).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
    })}`;
  }
  if (leftMs !== null && expenseMs > leftMs && member.left_at) {
    return `Left ${new Date(member.left_at).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
    })}`;
  }
  return null;
}

export function QuickExpenseModal({
  isOpen,
  onClose,
  isAdmin,
}: {
  isOpen: boolean;
  onClose: () => void;
  isAdmin: boolean;
}) {
  const trip = useTripStore((s) => s.trip);
  const members = useTripStore((s) => s.members);
  const activeMemberId = useTripStore((s) => s.activeMemberId);
  const isMutating = useTripStore((s) => s.isMutating);
  const addExpenseWithSplits = useTripStore((s) => s.addExpenseWithSplits);

  const [shouldRender, setShouldRender] = useState(isOpen);
  const [mountedOpen, setMountedOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("food");
  const [expenseDateLocal, setExpenseDateLocal] = useState("");
  const [isFixedUpfront, setIsFixedUpfront] = useState(false);
  const [paidByMemberId, setPaidByMemberId] = useState("");
  const [splitType, setSplitType] = useState<SplitType>("equal");
  const [adminOverride, setAdminOverride] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [exactInputs, setExactInputs] = useState<Record<string, string>>({});

  // Interruptible enter/exit lifecycle so closing animates out before unmount
  useEffect(() => {
    if (isOpen && trip) {
      setShouldRender(true);
      const defaultDateLocal = getDefaultExpenseDatetimeLocal(
        trip.start_date,
        trip.end_date
      );
      const defaultIso = new Date(defaultDateLocal).toISOString();
      const initialEligible = getEligibleMembers(members, defaultIso, {
        isFixedUpfront: false,
      }).map((m) => m.id);

      setTitle("");
      setAmountInput("");
      setCategory("food");
      setExpenseDateLocal(defaultDateLocal);
      setIsFixedUpfront(false);
      setPaidByMemberId(activeMemberId ?? members[0]?.id ?? "");
      setSplitType("equal");
      setAdminOverride(false);
      setSelectedIds(initialEligible);
      setExactInputs({});

      const frame = requestAnimationFrame(() => setMountedOpen(true));
      return () => cancelAnimationFrame(frame);
    }

    setMountedOpen(false);
    const timer = window.setTimeout(() => {
      setShouldRender(false);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [isOpen, trip, members, activeMemberId]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const expenseDateIso = useMemo(() => {
    if (!expenseDateLocal) return new Date().toISOString();
    const parsed = new Date(expenseDateLocal);
    return Number.isNaN(parsed.getTime())
      ? new Date().toISOString()
      : parsed.toISOString();
  }, [expenseDateLocal]);

  // Re-evaluate temporal eligibility when expense date, upfront toggle, or override changes
  useEffect(() => {
    if (!isOpen) return;
    if (isFixedUpfront) {
      setSelectedIds(members.map((m) => m.id));
      return;
    }
    const eligible = getEligibleMembers(members, expenseDateIso, {
      isFixedUpfront: false,
    }).map((m) => m.id);

    setSelectedIds((prev) => {
      if (isAdmin && adminOverride) {
        // Keep existing checked members that are still valid IDs, plus newly eligible
        const memberSet = new Set(members.map((m) => m.id));
        const merged = new Set([
          ...prev.filter((id) => memberSet.has(id)),
          ...eligible,
        ]);
        return Array.from(merged);
      }
      return eligible;
    });
  }, [isOpen, expenseDateIso, isFixedUpfront, members, isAdmin, adminOverride]);

  const parsedAmountPaise = useMemo(() => {
    const trimmed = amountInput.trim();
    if (!trimmed) return 0;
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num <= 0) return 0;
    return toPaise(num);
  }, [amountInput]);

  const equalSplitPreview = useMemo(() => {
    if (parsedAmountPaise <= 0 || selectedIds.length === 0) return [];
    return calculateEqualSplit(parsedAmountPaise, selectedIds);
  }, [parsedAmountPaise, selectedIds]);

  const exactValidation = useMemo(() => {
    if (splitType !== "exact" || parsedAmountPaise <= 0) return null;
    const entries = selectedIds.map((memberId) => {
      const raw = exactInputs[memberId]?.trim() ?? "0";
      const val = Number(raw || "0");
      const amountPaise =
        Number.isFinite(val) && val >= 0 ? toPaise(val) : -1;
      return { memberId, amountPaise };
    });
    if (entries.some((e) => e.amountPaise < 0)) {
      return {
        isValid: false,
        sumPaise: 0,
        deltaPaise: parsedAmountPaise,
        shares: [],
      };
    }
    return validateExactSplits(parsedAmountPaise, entries);
  }, [splitType, parsedAmountPaise, selectedIds, exactInputs]);

  if (!shouldRender || !trip) return null;

  const toggleMember = (member: TripMember) => {
    const eligibleByTime =
      isFixedUpfront || isMemberEligibleAtDate(member, expenseDateIso);
    if (!eligibleByTime && !(isAdmin && adminOverride)) {
      return;
    }

    setSelectedIds((prev) =>
      prev.includes(member.id)
        ? prev.filter((id) => id !== member.id)
        : [...prev, member.id]
    );
  };

  const handleSelectAllToggle = () => {
    const selectableIds = members
      .filter(
        (m) =>
          isFixedUpfront ||
          (isAdmin && adminOverride) ||
          isMemberEligibleAtDate(m, expenseDateIso)
      )
      .map((m) => m.id);

    const allSelected =
      selectableIds.length > 0 &&
      selectableIds.every((id) => selectedIds.includes(id));

    setSelectedIds(allSelected ? [] : selectableIds);
  };

  const canSubmit =
    title.trim().length > 0 &&
    parsedAmountPaise > 0 &&
    paidByMemberId.length > 0 &&
    selectedIds.length > 0 &&
    (splitType === "equal" || Boolean(exactValidation?.isValid)) &&
    !isMutating;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) return;

    const shares =
      splitType === "equal"
        ? equalSplitPreview
        : exactValidation?.shares ?? [];

    const created = await addExpenseWithSplits({
      title: title.trim(),
      amount_paise: parsedAmountPaise,
      category,
      expense_date: expenseDateIso,
      is_fixed_upfront: isFixedUpfront,
      paid_by_member_id: paidByMemberId,
      split_type: splitType,
      splits: shares.map((s) => ({
        member_id: s.memberId,
        owed_amount_paise: s.owedAmountPaise,
      })),
    });

    if (created) {
      onClose();
    }
  };

  const currency = trip.base_currency;
  const payerIncluded = selectedIds.includes(paidByMemberId);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-expense-title"
      data-open={mountedOpen ? "true" : "false"}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="ts-modal-backdrop fixed inset-0 z-40 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div
        data-open={mountedOpen ? "true" : "false"}
        className="ts-modal-panel max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl sm:rounded-2xl sm:p-6"
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <div>
            <h2 id="quick-expense-title" className="text-base font-bold sm:text-lg">
              Quick-Add Expense
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Amounts convert to integer subunits for exact zero-drift splits.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-[var(--surface-muted)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-7">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Expense Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Pushkar Cafe Lunch"
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-5">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Amount ({currency})
              </label>
              <input
                type="number"
                required
                step="0.01"
                min="0.01"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="0.00"
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Paid By
              </label>
              <select
                value={paidByMemberId}
                onChange={(e) => setPaidByMemberId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.display_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Expense Date &amp; Time
              </label>
              <input
                type="datetime-local"
                required
                value={expenseDateLocal}
                onChange={(e) => setExpenseDateLocal(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5 py-2 text-xs focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Upfront + Split Type + Admin Override */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={isFixedUpfront}
                  onChange={(e) => setIsFixedUpfront(e.target.checked)}
                  className="h-4 w-4 rounded accent-teal-700"
                />
                Upfront Fixed Cost (Include all members)
              </label>

              {isAdmin && !isFixedUpfront ? (
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300">
                  <input
                    type="checkbox"
                    checked={adminOverride}
                    onChange={(e) => setAdminOverride(e.target.checked)}
                    className="h-4 w-4 rounded accent-indigo-600"
                  />
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Admin Temporal Override
                </label>
              ) : null}
            </div>

            <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSplitType("equal")}
                className={`rounded-md px-3 py-1 font-semibold transition-colors ${
                  splitType === "equal"
                    ? "bg-teal-700 text-white"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                Equal Split
              </button>
              <button
                type="button"
                onClick={() => setSplitType("exact")}
                className={`rounded-md px-3 py-1 font-semibold transition-colors ${
                  splitType === "exact"
                    ? "bg-teal-700 text-white"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                Exact Split
              </button>
            </div>
          </div>

          {/* Beneficiaries */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">
                Split Among ({selectedIds.length} of {members.length})
              </span>
              <button
                type="button"
                onClick={handleSelectAllToggle}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline dark:text-teal-300"
              >
                <CheckSquare className="h-3.5 w-3.5" />
                Toggle All Eligible
              </button>
            </div>

            <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--background)]">
              {members.map((member) => {
                const isEligibleByTime =
                  isFixedUpfront ||
                  isMemberEligibleAtDate(member, expenseDateIso);
                const canToggle =
                  isEligibleByTime || (isAdmin && adminOverride);
                const checked = selectedIds.includes(member.id);
                const exclusionReason = !isFixedUpfront
                  ? getTemporalExclusionReason(member, expenseDateIso)
                  : null;
                const equalShare = equalSplitPreview.find(
                  (s) => s.memberId === member.id
                );

                return (
                  <div
                    key={member.id}
                    className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm ${
                      !canToggle ? "opacity-55" : ""
                    }`}
                  >
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!canToggle}
                        onChange={() => toggleMember(member)}
                        className="h-4 w-4 rounded accent-teal-700 disabled:cursor-not-allowed"
                      />
                      <span className="truncate text-xs font-medium sm:text-sm">
                        {member.display_name}
                      </span>
                      {member.id === paidByMemberId ? (
                        <span className="rounded-full bg-teal-700/10 px-2 py-0.5 text-[10px] font-semibold text-teal-700 dark:text-teal-300">
                          Payer
                        </span>
                      ) : null}
                      {exclusionReason ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                          {exclusionReason}
                        </span>
                      ) : null}
                    </label>

                    {splitType === "equal" ? (
                      <span className="font-mono text-xs font-medium text-slate-600 dark:text-slate-300">
                        {checked && equalShare
                          ? formatPaise(equalShare.owedAmountPaise, currency)
                          : formatPaise(0, currency)}
                      </span>
                    ) : (
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        disabled={!checked}
                        value={checked ? exactInputs[member.id] ?? "" : ""}
                        onChange={(e) =>
                          setExactInputs((prev) => ({
                            ...prev,
                            [member.id]: e.target.value,
                          }))
                        }
                        placeholder="0.00"
                        className="w-28 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-right font-mono text-xs focus:border-teal-600 focus:outline-none disabled:opacity-40"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {payerIncluded ? (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Payer is included in the split: their personal share counts
                toward consumption stats and cancels out in net debt.
              </p>
            ) : null}

            {splitType === "exact" &&
            exactValidation &&
            parsedAmountPaise > 0 &&
            !exactValidation.isValid ? (
              <div className="flex items-center gap-2 rounded-xl border border-amber-300/70 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  {exactValidation.deltaPaise > 0
                    ? `Remaining to assign: ${formatPaise(
                        exactValidation.deltaPaise,
                        currency
                      )}`
                    : `Over-allocated by: ${formatPaise(
                        Math.abs(exactValidation.deltaPaise),
                        currency
                      )}`}
                </span>
              </div>
            ) : null}
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-[var(--border)] pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[var(--border)] px-4 py-2.5 text-xs font-semibold hover:bg-[var(--surface-muted)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="ts-press rounded-xl bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isMutating ? "Saving..." : "Save Expense"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
