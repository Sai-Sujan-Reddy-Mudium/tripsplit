"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Lock,
  MapPin,
  Plus,
  Receipt,
  Route,
  Scale,
  Users,
} from "lucide-react";
import {
  AnalyticsSkeleton,
  TripWorkspaceSkeleton,
} from "@/components/ui/Skeleton";
import { MembersAttendancePanel } from "@/components/trip/MembersAttendancePanel";
import { RoutePlanner } from "@/components/route/RoutePlanner";
import { QuickExpenseModal } from "@/components/expense/QuickExpenseModal";
import { ExpenseFeed } from "@/components/expense/ExpenseFeed";
import { LiveBalanceHeader } from "@/components/balance/LiveBalanceHeader";
import { useTripStore } from "@/store/useTripStore";

const SettlementAnalyticsDashboard = dynamic(
  () =>
    import("@/components/analytics/SettlementAnalyticsDashboard").then(
      (mod) => mod.SettlementAnalyticsDashboard
    ),
  {
    ssr: false,
    loading: () => <AnalyticsSkeleton />,
  }
);

type WorkspaceTab = "route" | "expenses" | "members" | "settlement";

export function TripWorkspace({ tripId }: { tripId: string }) {
  const trip = useTripStore((s) => s.trip);
  const members = useTripStore((s) => s.members);
  const routeStops = useTripStore((s) => s.routeStops);
  const expenses = useTripStore((s) => s.expenses);
  const activeMemberId = useTripStore((s) => s.activeMemberId);
  const isLoading = useTripStore((s) => s.isLoading);
  const isOfflineDemo = useTripStore((s) => s.isOfflineDemo);
  const error = useTripStore((s) => s.error);
  const loadTrip = useTripStore((s) => s.loadTrip);
  const subscribeToTrip = useTripStore((s) => s.subscribeToTrip);
  const setActiveMemberId = useTripStore((s) => s.setActiveMemberId);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("route");
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const tabBtnRefs = useRef<Record<WorkspaceTab, HTMLButtonElement | null>>({
    route: null,
    expenses: null,
    members: null,
    settlement: null,
  });
  const [tabClip, setTabClip] = useState("inset(0 75% 0 0 round 8px)");

  useLayoutEffect(() => {
    const updateClip = () => {
      const container = tabListRef.current;
      const activeBtn = tabBtnRefs.current[activeTab];
      if (!container || !activeBtn) return;

      const totalWidth = container.clientWidth;
      if (totalWidth <= 0) return;

      const leftPct = (activeBtn.offsetLeft / totalWidth) * 100;
      const rightPct =
        ((totalWidth - (activeBtn.offsetLeft + activeBtn.offsetWidth)) /
          totalWidth) *
        100;

      setTabClip(
        `inset(0 ${Math.max(0, rightPct).toFixed(2)}% 0 ${Math.max(
          0,
          leftPct
        ).toFixed(2)}% round 8px)`
      );
    };

    updateClip();
    window.addEventListener("resize", updateClip);
    const observer =
      typeof ResizeObserver !== "undefined" && tabListRef.current
        ? new ResizeObserver(updateClip)
        : null;
    if (observer && tabListRef.current) {
      observer.observe(tabListRef.current);
    }
    return () => {
      window.removeEventListener("resize", updateClip);
      observer?.disconnect();
    };
  }, [activeTab, routeStops.length, expenses.length, members.length]);

  useEffect(() => {
    void loadTrip(tripId);
  }, [tripId, loadTrip]);

  // Subscribe to Realtime only after loadTrip confirms live Supabase state
  useEffect(() => {
    if (!trip?.id || isOfflineDemo) return;
    return subscribeToTrip(trip.id);
  }, [trip?.id, isOfflineDemo, subscribeToTrip]);

  // Auto-focus Settlement & Analytics tab if trip becomes closed
  useEffect(() => {
    if (trip?.status === "closed") {
      setActiveTab("settlement");
    }
  }, [trip?.status]);

  if (isLoading) {
    return <TripWorkspaceSkeleton />;
  }

  if (error || !trip) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8">
          <h1 className="text-lg font-bold">Unable to open trip workspace</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {error ?? "This trip may have been deleted or requires an invite."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-medium hover:bg-[var(--surface-muted)]"
            >
              Return Home
            </Link>
            <Link
              href="/demo"
              className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Open Demo Trip
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activeMember = activeMemberId
    ? members.find((m) => m.id === activeMemberId) ?? null
    : null;
  const isAdmin = activeMember?.role === "admin";
  const isTripClosed = trip.status === "closed";

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              aria-label="Back to Home"
              className="rounded-lg border border-[var(--border)] p-2 text-slate-600 hover:bg-[var(--surface-muted)] dark:text-slate-300"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-base font-bold sm:text-lg">
                  {trip.name}
                </h1>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    isTripClosed
                      ? "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                  }`}
                >
                  {isTripClosed ? "Closed" : "Active"}
                </span>
                {trip.is_demo ? (
                  <span className="rounded-full bg-teal-700/10 px-2 py-0.5 text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                    {isOfflineDemo ? "Offline Demo" : "Live Demo"}
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {trip.origin} &rarr; {trip.destination}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {trip.start_date} to {trip.end_date}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {trip.is_demo && members.length > 0 ? (
              <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                <span className="hidden sm:inline">Acting as:</span>
                <select
                  value={activeMember?.id ?? ""}
                  onChange={(e) => setActiveMemberId(e.target.value)}
                  aria-label="Acting as trip member"
                  className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 py-1.5 text-xs font-medium focus:border-teal-600 focus:outline-none"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.display_name} ({m.role})
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            {!isTripClosed ? (
              <button
                type="button"
                onClick={() => setIsExpenseModalOpen(true)}
                className="ts-press inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Expense
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {isTripClosed ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-300 bg-slate-100 px-4 py-2.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
            <span className="inline-flex items-center gap-2">
              <Lock className="h-3.5 w-3.5" />
              This trip is closed. Route stops, attendance, and expense edits are locked.
            </span>
            <button
              type="button"
              onClick={() => setActiveTab("settlement")}
              className="font-semibold text-teal-700 hover:underline dark:text-teal-300"
            >
              View Settlement Plan
            </button>
          </div>
        ) : null}

        <LiveBalanceHeader />

        {/* Tab Bar with proportional mobile sizing and clip-path active indicator */}
        <div
          ref={tabListRef}
          role="tablist"
          aria-label="Trip workspace sections"
          className="relative flex w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 sm:inline-flex sm:w-auto"
        >
          <button
            ref={(el) => {
              tabBtnRefs.current.route = el;
            }}
            type="button"
            role="tab"
            aria-selected={activeTab === "route"}
            onClick={() => setActiveTab("route")}
            className="inline-flex flex-auto items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-2 text-xs font-semibold text-slate-600 hover:bg-[var(--surface-muted)] dark:text-slate-300 sm:flex-initial sm:gap-1.5 sm:px-4"
          >
            <Route className="h-3.5 w-3.5 shrink-0" />
            <span>
              Route
              <span className="hidden min-[420px]:inline">
                {" "}
                ({routeStops.length})
              </span>
            </span>
          </button>
          <button
            ref={(el) => {
              tabBtnRefs.current.expenses = el;
            }}
            type="button"
            role="tab"
            aria-selected={activeTab === "expenses"}
            onClick={() => setActiveTab("expenses")}
            className="inline-flex flex-auto items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-2 text-xs font-semibold text-slate-600 hover:bg-[var(--surface-muted)] dark:text-slate-300 sm:flex-initial sm:gap-1.5 sm:px-4"
          >
            <Receipt className="h-3.5 w-3.5 shrink-0" />
            <span>
              Expenses
              <span className="hidden min-[420px]:inline">
                {" "}
                ({expenses.length})
              </span>
            </span>
          </button>
          <button
            ref={(el) => {
              tabBtnRefs.current.members = el;
            }}
            type="button"
            role="tab"
            aria-selected={activeTab === "members"}
            onClick={() => setActiveTab("members")}
            className="inline-flex flex-auto items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-2 text-xs font-semibold text-slate-600 hover:bg-[var(--surface-muted)] dark:text-slate-300 sm:flex-initial sm:gap-1.5 sm:px-4"
          >
            <Users className="h-3.5 w-3.5 shrink-0" />
            <span>
              Members
              <span className="hidden min-[420px]:inline">
                {" "}
                ({members.length})
              </span>
            </span>
          </button>
          <button
            ref={(el) => {
              tabBtnRefs.current.settlement = el;
            }}
            type="button"
            role="tab"
            aria-selected={activeTab === "settlement"}
            onClick={() => setActiveTab("settlement")}
            className="inline-flex flex-auto items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-2 text-xs font-semibold text-slate-600 hover:bg-[var(--surface-muted)] dark:text-slate-300 sm:flex-initial sm:gap-1.5 sm:px-4"
          >
            <Scale className="h-3.5 w-3.5 shrink-0" />
            <span>Settle</span>
          </button>

          {/* Clipped active-state duplicate layer */}
          <div
            aria-hidden="true"
            style={{ clipPath: tabClip }}
            className="ts-tabs-active-copy pointer-events-none absolute inset-0 flex p-1"
          >
            <span className="inline-flex flex-auto items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-teal-700 px-2 py-2 text-xs font-semibold text-white sm:flex-initial sm:gap-1.5 sm:px-4">
              <Route className="h-3.5 w-3.5 shrink-0" />
              <span>
                Route
                <span className="hidden min-[420px]:inline">
                  {" "}
                  ({routeStops.length})
                </span>
              </span>
            </span>
            <span className="inline-flex flex-auto items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-teal-700 px-2 py-2 text-xs font-semibold text-white sm:flex-initial sm:gap-1.5 sm:px-4">
              <Receipt className="h-3.5 w-3.5 shrink-0" />
              <span>
                Expenses
                <span className="hidden min-[420px]:inline">
                  {" "}
                  ({expenses.length})
                </span>
              </span>
            </span>
            <span className="inline-flex flex-auto items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-teal-700 px-2 py-2 text-xs font-semibold text-white sm:flex-initial sm:gap-1.5 sm:px-4">
              <Users className="h-3.5 w-3.5 shrink-0" />
              <span>
                Members
                <span className="hidden min-[420px]:inline">
                  {" "}
                  ({members.length})
                </span>
              </span>
            </span>
            <span className="inline-flex flex-auto items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-teal-700 px-2 py-2 text-xs font-semibold text-white sm:flex-initial sm:gap-1.5 sm:px-4">
              <Scale className="h-3.5 w-3.5 shrink-0" />
              <span>Settle</span>
            </span>
          </div>
        </div>

        {activeTab === "members" ? (
          <MembersAttendancePanel
            isAdmin={isAdmin}
            isTripClosed={isTripClosed}
          />
        ) : null}

        {activeTab === "route" ? (
          <RoutePlanner isTripClosed={isTripClosed} />
        ) : null}

        {activeTab === "expenses" ? (
          <ExpenseFeed
            isAdmin={isAdmin}
            isTripClosed={isTripClosed}
            onOpenAddExpense={() => setIsExpenseModalOpen(true)}
          />
        ) : null}

        {activeTab === "settlement" ? (
          <SettlementAnalyticsDashboard
            isAdmin={isAdmin}
            isTripClosed={isTripClosed}
            onOpenAddExpense={() => setIsExpenseModalOpen(true)}
          />
        ) : null}
      </main>

      <QuickExpenseModal
        isOpen={isExpenseModalOpen}
        onClose={() => setIsExpenseModalOpen(false)}
        isAdmin={isAdmin}
      />
    </div>
  );
}
