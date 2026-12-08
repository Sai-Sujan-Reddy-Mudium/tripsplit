import Link from "next/link";
import { ArrowRight, MapPin, Receipt, Scale, Users } from "lucide-react";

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
  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-sm font-bold text-white">
              TS
            </span>
            <span className="text-lg font-semibold tracking-tight">
              TripSplit
            </span>
          </div>
          <nav className="flex items-center gap-3 text-sm">
            <Link
              href="/demo"
              className="rounded-lg bg-teal-700 px-3.5 py-2 font-medium text-white transition-colors hover:bg-teal-800"
            >
              Explore Demo Trip
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-teal-700 dark:text-teal-300">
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
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
                >
                  Explore Live Demo Trip
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Rajasthan Circuit: Delhi &rarr; Jaipur &rarr; Ajmer &rarr; Pushkar &rarr; Udaipur
                </span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm sm:p-6">
                <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Sample Trip Snapshot
                    </p>
                    <h2 className="text-base font-semibold">
                      Rajasthan Winter Loop
                    </h2>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    Active
                  </span>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
                  <div className="rounded-lg bg-[var(--surface-muted)] p-3">
                    <dt className="text-xs text-slate-500 dark:text-slate-400">
                      Route Stops
                    </dt>
                    <dd className="mt-1 font-semibold">5 Cities</dd>
                  </div>
                  <div className="rounded-lg bg-[var(--surface-muted)] p-3">
                    <dt className="text-xs text-slate-500 dark:text-slate-400">
                      Attendance
                    </dt>
                    <dd className="mt-1 font-semibold">Late Joiner Ready</dd>
                  </div>
                </dl>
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
