"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { calculateMemberBalances, formatPaise } from "@/lib/financeEngine";
import { useTripStore } from "@/store/useTripStore";

export function LiveBalanceHeader() {
  const trip = useTripStore((s) => s.trip);
  const members = useTripStore((s) => s.members);
  const expenses = useTripStore((s) => s.expenses);
  const expenseSplits = useTripStore((s) => s.expenseSplits);
  const activeMemberId = useTripStore((s) => s.activeMemberId);

  const [isExpanded, setIsExpanded] = useState(false);
  const statusPillRef = useRef<HTMLSpanElement | null>(null);
  const prevNetKeyRef = useRef<string | null>(null);

  const balances = useMemo(
    () => calculateMemberBalances(members, expenses, expenseSplits),
    [members, expenses, expenseSplits]
  );

  const totalSpendPaise = useMemo(
    () => expenses.reduce((sum, e) => sum + e.amount_paise, 0),
    [expenses]
  );

  const viewerBalance =
    balances.find((b) => b.memberId === activeMemberId) ?? balances[0] ?? null;

  // Subtle, interruptible confirmation pulse on net-balance state changes (no initial delay)
  useEffect(() => {
    const key = viewerBalance
      ? `${viewerBalance.memberId}:${viewerBalance.netBalancePaise}`
      : null;
    if (prevNetKeyRef.current === null) {
      prevNetKeyRef.current = key;
      return;
    }
    if (prevNetKeyRef.current === key) return;
    prevNetKeyRef.current = key;

    const el = statusPillRef.current;
    if (!el) return;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    el.getAnimations().forEach((anim) => anim.cancel());
    el.animate(
      prefersReducedMotion
        ? [{ opacity: 0.7 }, { opacity: 1 }]
        : [
            { opacity: 0.75, transform: "scale(0.95)" },
            { opacity: 1, transform: "scale(1)" },
          ],
      {
        duration: prefersReducedMotion ? 140 : 200,
        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
      }
    );
  }, [viewerBalance]);

  if (!trip) return null;

  const currency = trip.base_currency;

  const creditors = balances
    .filter((b) => b.netBalancePaise > 0)
    .sort((a, b) => b.netBalancePaise - a.netBalancePaise);
  const debtors = balances
    .filter((b) => b.netBalancePaise < 0)
    .sort((a, b) => a.netBalancePaise - b.netBalancePaise);
  const settled = balances.filter((b) => b.netBalancePaise === 0);

  const viewerToneClass = !viewerBalance
    ? "border-[var(--border)] bg-[var(--surface)]"
    : viewerBalance.status === "owed"
    ? "border-emerald-300/80 bg-emerald-50/70 text-emerald-950 dark:border-emerald-800/70 dark:bg-emerald-950/30 dark:text-emerald-100"
    : viewerBalance.status === "owes"
    ? "border-rose-300/80 bg-rose-50/70 text-rose-950 dark:border-rose-800/70 dark:bg-rose-950/30 dark:text-rose-100"
    : "border-[var(--border)] bg-[var(--surface-muted)] text-slate-600 dark:text-slate-300";

  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
      <div className="grid gap-3 lg:grid-cols-12 lg:items-center">
        {/* Viewer Net Status Card */}
        <div
          className={`ts-balance-pill rounded-xl border px-4 py-3 lg:col-span-4 ${viewerToneClass}`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-80">
              {viewerBalance ? `${viewerBalance.displayName} Net Status` : "Your Net Status"}
            </p>
            {viewerBalance ? (
              <span
                ref={statusPillRef}
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                  viewerBalance.status === "owed"
                    ? "bg-emerald-600/15 text-emerald-800 dark:text-emerald-200"
                    : viewerBalance.status === "owes"
                    ? "bg-rose-600/15 text-rose-800 dark:text-rose-200"
                    : "bg-slate-500/15 text-slate-700 dark:text-slate-300"
                }`}
              >
                {viewerBalance.status === "owed"
                  ? "Owed"
                  : viewerBalance.status === "owes"
                  ? "Owes"
                  : "Settled"}
              </span>
            ) : null}
          </div>
          {viewerBalance ? (
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span
                className={`text-lg font-bold tabular-nums sm:text-xl ${
                  viewerBalance.status === "settled" ? "line-through" : ""
                }`}
              >
                {viewerBalance.status === "owed"
                  ? `You are owed ${formatPaise(
                      viewerBalance.netBalancePaise,
                      currency
                    )}`
                  : viewerBalance.status === "owes"
                  ? `You owe ${formatPaise(
                      Math.abs(viewerBalance.netBalancePaise),
                      currency
                    )}`
                  : `Settled ${formatPaise(0, currency)}`}
              </span>
            </div>
          ) : (
            <p className="mt-1 text-sm font-medium">No members yet</p>
          )}
        </div>

        {/* Trip Spend & Paid/Consumed Snapshot */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-6">
          <div className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5">
            <dt className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <Wallet className="h-3.5 w-3.5 shrink-0" />
              Total Trip Spend
            </dt>
            <dd className="mt-1 font-mono text-sm font-bold tabular-nums sm:text-base">
              {formatPaise(totalSpendPaise, currency)}
            </dd>
          </div>

          <div className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5">
            <dt className="text-[11px] text-slate-500 dark:text-slate-400">
              Your Paid / Share
            </dt>
            <dd className="mt-1 font-mono text-xs font-semibold tabular-nums sm:text-sm">
              {viewerBalance
                ? `${formatPaise(
                    viewerBalance.totalPaidPaise,
                    currency
                  )} / ${formatPaise(
                    viewerBalance.totalConsumedPaise,
                    currency
                  )}`
                : "—"}
            </dd>
          </div>
        </div>

        <div className="flex justify-end lg:col-span-2">
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-expanded={isExpanded}
            className="ts-press inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2.5 text-xs font-semibold hover:bg-[var(--surface-muted)] sm:w-auto"
          >
            {isExpanded ? (
              <>
                Hide Split
                <ChevronUp className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                All Balances
                <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>
      </div>

      {isExpanded ? (
        <div className="ts-panel-reveal mt-4 grid gap-4 border-t border-[var(--border)] pt-4 md:grid-cols-2">
          {/* Who is owed */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3.5">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              <TrendingUp className="h-3.5 w-3.5" />
              Who Is Owed ({creditors.length})
            </h3>
            {creditors.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Nobody is owed money right now.
              </p>
            ) : (
              <ul className="mt-2.5 space-y-2">
                {creditors.map((b) => (
                  <li
                    key={b.memberId}
                    className="flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-medium">{b.displayName}</span>
                      <span className="ml-2 text-[11px] text-slate-500 dark:text-slate-400">
                        Paid {formatPaise(b.totalPaidPaise, currency)}
                      </span>
                    </div>
                    <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      +{formatPaise(b.netBalancePaise, currency)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Who owes */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3.5">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400">
              <TrendingDown className="h-3.5 w-3.5" />
              Who Owes ({debtors.length})
            </h3>
            {debtors.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                No outstanding debts right now.
              </p>
            ) : (
              <ul className="mt-2.5 space-y-2">
                {debtors.map((b) => (
                  <li
                    key={b.memberId}
                    className="flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-medium">{b.displayName}</span>
                      <span className="ml-2 text-[11px] text-slate-500 dark:text-slate-400">
                        Share {formatPaise(b.totalConsumedPaise, currency)}
                      </span>
                    </div>
                    <span className="font-mono font-semibold text-rose-700 dark:text-rose-400">
                      {formatPaise(b.netBalancePaise, currency)}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {settled.length > 0 ? (
              <div className="mt-3 border-t border-[var(--border)] pt-2">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Settled:{" "}
                  {settled.map((s) => (
                    <span key={s.memberId} className="mr-2 line-through">
                      {s.displayName}
                    </span>
                  ))}
                </p>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
