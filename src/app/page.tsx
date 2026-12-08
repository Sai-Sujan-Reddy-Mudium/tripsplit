"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Compass,
  MapPin,
  Plus,
  Receipt,
  Scale,
  Ticket,
  Users,
} from "lucide-react";

const FEATURES = [
  {
    icon: MapPin,
    title: "Multi-Stop Route Planner",
    description:
      "Build ordered itineraries with mid-route stop insertions and per-leg transit modes synced in real time.",
  },
  {
    icon: Users,
    title: "Temporal Attendance",
    description:
      "Track late joiners and early leavers with joined_at and left_at windows that auto-filter expense splits.",
  },
  {
    icon: Receipt,
    title: "Deterministic Paise Math",
    description:
      "Zero floating-point drift. Integer subunit rounding guarantees split sums match the receipt to the last paisa.",
  },
  {
    icon: Scale,
    title: "Minimized Settlements",
    description:
      "Resolve circular debts across the group into the minimum possible peer-to-peer transfers at trip close.",
  },
];

export default function HomePage() {
  const router = useRouter();
  const [joinCode, setJoinCode] = useState("");

  const handleJoinSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned) return;
    router.push(`/join/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-sm font-bold text-white">
              TS
            </span>
            <span className="text-lg font-semibold tracking-tight">
              TripSplit
            </span>
          </Link>
          <nav className="flex items-center gap-2 sm:gap-3 text-sm">
            <Link
              href="/auth"
              className="rounded-lg border border-[var(--border)] px-3 py-2 font-medium transition-colors hover:bg-[var(--surface-muted)]"
            >
              Sign In
            </Link>
            <Link
              href="/trips/new"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-3.5 py-2 font-medium transition-colors hover:bg-[var(--surface-muted)]"
            >
              <Plus className="h-4 w-4" />
              New Trip
            </Link>
            <Link
              href="/demo"
              className="ts-press rounded-lg bg-teal-700 px-3.5 py-2 font-medium text-white transition-colors hover:bg-teal-800"
            >
              Demo Trip
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-teal-700 dark:text-teal-300">
                <Compass className="h-3.5 w-3.5" />
                Collaborative Multi-Stop Travel Ledger
              </div>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                Plan the route, track shared expenses, settle up cleanly.
              </h1>
              <p className="max-w-2xl text-base text-slate-600 dark:text-slate-300 sm:text-lg">
                TripSplit keeps multi-stop itineraries, dynamic attendance
                windows, and exact integer-paisa expense splits synchronized across
                every traveler&apos;s browser.
              </p>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/demo"
                  className="ts-press inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
                >
                  Explore Live Demo Trip
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/trips/new"
                  className="ts-press inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-3 text-sm font-semibold transition-colors hover:bg-[var(--surface-muted)]"
                >
                  <Plus className="h-4 w-4" />
                  Create New Trip
                </Link>
              </div>

              <form
                onSubmit={handleJoinSubmit}
                className="flex flex-col gap-2 pt-2 sm:max-w-md sm:flex-row"
              >
                <div className="relative flex-1">
                  <Ticket className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    placeholder="Enter invite code (e.g. RAJ2026)"
                    aria-label="Trip invite code"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2.5 pr-3 pl-9 text-sm uppercase placeholder:normal-case focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="ts-press rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-medium transition-colors hover:bg-[var(--surface-muted)]"
                >
                  Join Trip
                </button>
              </form>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm sm:p-6">
                <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Instant Evaluator Sandbox
                    </p>
                    <h2 className="text-base font-semibold">
                      Rajasthan Winter Circuit
                    </h2>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    RAJ2026
                  </span>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Delhi &rarr; Jaipur &rarr; Ajmer &rarr; Pushkar &rarr; Udaipur.
                  Includes 5 travelers with a Day-4 late joiner, a Day-3 early
                  leaver, upfront stays, and mixed equal/exact splits.
                </p>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-lg bg-[var(--surface-muted)] p-3">
                    <dt className="text-xs text-slate-500 dark:text-slate-400">
                      Route Stops
                    </dt>
                    <dd className="mt-1 font-semibold">5 Cities</dd>
                  </div>
                  <div className="rounded-lg bg-[var(--surface-muted)] p-3">
                    <dt className="text-xs text-slate-500 dark:text-slate-400">
                      Seeded Spend
                    </dt>
                    <dd className="mt-1 font-semibold">&#8377;39,000.00</dd>
                  </div>
                </dl>
                <Link
                  href="/demo"
                  className="ts-press mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700/10 px-4 py-2.5 text-sm font-semibold text-teal-800 transition-colors hover:bg-teal-700/15 dark:text-teal-300"
                >
                  Open Pre-Filled Workspace
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-[var(--border)] bg-[var(--surface)]">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <article
                    key={feature.title}
                    className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-5"
                  >
                    <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-teal-700/10 text-teal-700 dark:text-teal-300">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-3 text-sm font-semibold">
                      {feature.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {feature.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] py-6 text-center text-xs text-slate-500 dark:text-slate-400">
        TripSplit &mdash; Responsive Web Application
      </footer>
    </div>
  );
}
