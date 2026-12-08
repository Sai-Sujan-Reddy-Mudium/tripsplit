# TripSplit

A collaborative, multi-user web application for planning multi-stop group trips, managing dynamic attendance windows for late joiners and early leavers, tracking shared expenses with deterministic integer-paisa math, and generating minimized end-of-trip settlements.

---

## Live Access

- **Production Web App (Vercel):** `https://your-tripsplit-deployment.vercel.app` *(replace with your live deployment URL)*
- **1-Click Interactive Demo:** [`/demo`](http://localhost:3000/demo) — Opens the pre-seeded **Rajasthan Winter Circuit** (`Delhi -> Jaipur -> Ajmer -> Pushkar -> Udaipur`, invite code `RAJ2026`) immediately with zero sign-up barriers. Includes an **Acting As** role switcher to preview both `Admin` and `Member` perspectives.

---

## Key Features

- **Multi-Stop Route & Transit Planner:** Build an ordered itinerary from origin to destination, insert stops between any two existing legs, reorder stops seamlessly, record arrival/departure timestamps, stay durations, and notes, and choose per-leg travel modes (`car`, `train`, `bus`, `flight`, `bike`, `walking`).
- **Trip Creation & Temporal Attendance (`/trips/new`, `/join/[join_code]`):** Create trips with configurable base currencies (`INR`, `USD`, `EUR`, `GBP`), share invite codes or URLs, onboard mid-trip joiners with exact `joined_at` timestamps, and record early departures with `left_at` timestamps (`is_active = false`).
- **Context-Aware Quick-Add Expense Tracker:** Log `Equal` or `Exact` splits across categories (`stay`, `food`, `transport`, `activities`, `shopping`, `other`), toggle upfront fixed costs (`is_fixed_upfront`), filter ineligible members automatically by attendance window, apply Admin temporal overrides when needed, and preserve payer self-share tracking.
- **Live Running Balances & Activity Feed:** Monitor each member's real-time net position (`You are owed`, `You owe`, or `Settled`), expand the group-wide "Who Is Owed vs. Who Owes" breakdown, and search or filter the chronological expense feed with per-member split details.
- **Trip Closure & End-of-Trip Analytics:** Admins can close a trip (`status = 'closed'`) to lock route, attendance, and expense edits at both the client and database layers, unlocking interactive Recharts analytics (KPI summary cards, Category Breakdown donut chart, Day-Wise Spending bar chart, and Paid vs. Consumed grouped comparison) plus a copyable Minimized Settlement Plan.

---

## Core Algorithms & Data Integrity

All financial calculations run deterministically in pure TypeScript (`src/lib/financeEngine.ts`) without floating-point display arithmetic or LLM computation:

1. **Integer Subunit Boundary (`toPaise` / `formatPaise`):**
   Currency values are converted immediately into integer subunits (`Math.round((amount + Math.sign(amount) * 1e-9) * 100)`) upon entry. Every split, balance aggregation, and settlement transfer operates strictly on safe integers and formats back to localized currency strings only at the UI display layer.
2. **Temporal Eligibility Filtering (`isMemberEligibleAtDate`, `getEligibleMembers`):**
   Every traveler carries an attendance window `[joined_at, left_at]`. For a standard expense at `expenseDate`, a member is eligible by default only when `expenseDate >= joined_at` and (`left_at === null || expenseDate <= left_at`). Toggling `is_fixed_upfront` selects all trip members, and Admins may override temporal defaults explicitly.
3. **Deterministic Equal-Split Rounding (`calculateEqualSplit`):**
   When splitting `T` paise equally among `N` beneficiaries, each member receives `q = Math.floor(T / N)` paise, and the remainder `r = T % N` single paise are distributed `+1` each to the first `r` beneficiaries sorted deterministically by `memberId` ascending (for example, `₹100.00` across `3` members yields `₹33.34`, `₹33.33`, `₹33.33`). Exact splits are validated via `validateExactSplits` until assigned shares equal `T`.
4. **Payer Self-Inclusion & Live Net Balance (`calculateMemberBalances`):**
   For every member `m`, `NetBalance(m) = Sum(Paid by m) - Sum(Owed by m)`. Including the payer in an expense split records their personal consumption in `expense_splits` for accurate analytics while cancelling any self-debt cleanly to `0`.
5. **Greedy Min-Cash-Flow Debt Simplification (`simplifyDebts`):**
   Members are partitioned into Debtors (`NetBalance < 0`) and Creditors (`NetBalance > 0`). The algorithm iteratively pairs the largest remaining debtor `D` with the largest remaining creditor `C`, emitting transfer `D -> C` of `min(|D|, C)` until all balances reach `0`. Circular debts (`A -> B -> C -> A`) collapse to `0` transfers, and general ledgers resolve in at most `M - 1` transfers for `M` members.
6. **Atomic PostgreSQL RPCs & Row-Level Security (`supabase/migrations/`):**
   - `route_stops` enforces sequential `order_index` updates via a `DEFERRABLE INITIALLY DEFERRED` `(trip_id, order_index)` unique constraint.
   - `create_expense_with_splits` persists expenses and split rows atomically in a single transaction while validating split sums and trip openness.
   - Non-recursive `SECURITY DEFINER` RLS helpers (`is_trip_member`, `is_trip_admin`, `is_demo_trip`, `is_trip_open`) protect private trip data, lock closed trips against edits, and allow public demo evaluation.
   - `REPLICA IDENTITY FULL` on child tables ensures `INSERT`, `UPDATE`, and `DELETE` events broadcast cleanly over Supabase Realtime.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript
- **Styling & Motion:** Tailwind CSS v4 with GPU-composited CSS and WAAPI transitions (`prefers-reduced-motion` compliant)
- **State Management:** Modular Zustand store (`src/store/`) synchronized with Supabase Realtime
- **Charts:** Recharts (code-split via `next/dynamic`)
- **Backend & Database:** Supabase (PostgreSQL, Row-Level Security, Auth, Realtime)
- **Testing:** Vitest

---

## Local Setup & Environment Variables

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and supply your Supabase project credentials:

```bash
cp .env.example .env.local
```

Variables in `.env.example`:

- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase public anon key
- `SUPABASE_SERVICE_ROLE_KEY` — Optional key used only by local CLI seed scripts (`scripts/seed-demo.ts`), never exposed to client code

> **Interactive Fallback:** If `.env.local` is not yet configured, `/demo` still runs in interactive local demo mode using the seeded Rajasthan itinerary.

### 3. Apply Database Migrations & Demo Seed

Execute the following SQL files in order inside the Supabase SQL Editor (or via Supabase CLI):

1. [`supabase/migrations/001_init_schema.sql`](supabase/migrations/001_init_schema.sql) — Core tables, indexes, RLS helpers/policies, `join_trip_by_code` RPC, and Realtime publication setup.
2. [`supabase/migrations/002_lock_closed_trips_and_rpcs.sql`](supabase/migrations/002_lock_closed_trips_and_rpcs.sql) — `REPLICA IDENTITY FULL`, closed-trip write locks (`is_trip_open`), `get_trip_preview_by_join_code`, and atomic `create_expense_with_splits` RPC.
3. [`supabase/seed.sql`](supabase/seed.sql) — Idempotently seeds the public `Rajasthan Winter Circuit` demo trip (`RAJ2026`).

You can also seed the demo trip from Node 22+:

```bash
node scripts/seed-demo.ts
```

### 4. Run Locally & Verify

```bash
npm run dev
```

Visit `http://localhost:3000` and click **Explore Live Demo Trip** (`/demo`).

Available verification scripts:

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
```
