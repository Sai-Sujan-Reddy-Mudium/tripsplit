# TripSplit — Collaborative Multi-Stop Trip & Expense Planner

TripSplit is a responsive, collaborative web application for planning multi-stop group trips, managing partial-trip attendance (late joiners and early leavers), logging shared expenses in real time with deterministic integer-paisa math, and computing mathematically minimized end-of-trip settlements.

---

## Key Features

- **1-Click Pre-Filled Demo Trip (`/demo`):** Immediately explore the seeded **Rajasthan Winter Circuit** (`Delhi -> Jaipur -> Ajmer -> Pushkar -> Udaipur`, invite code `RAJ2026`) without creating multiple accounts. Includes an **Acting As** role switcher to test both `Admin` and `Member` capabilities, plus automatic local fallback when Supabase credentials are not yet configured.
- **Trip Creation & Shareable Invites (`/trips/new`, `/join/[join_code]`):** Create trips with base currency (`INR`, `USD`, `EUR`, `GBP`), generate unique join codes, and onboard mid-trip joiners with exact `joined_at` timestamps and `left_at` early-exit tracking.
- **Collaborative Multi-Stop Route Planner:** Build ordered itineraries with arbitrary mid-route stop insertions (`Insert Stop Here`), reordering, arrival/departure windows, stay durations, notes, and per-leg travel modes (`car`, `train`, `bus`, `flight`, `bike`, `walking`) synced across connected clients via Supabase Realtime.
- **Context-Aware Quick-Add Expense Modal:** Supports `Equal` and `Exact` splits, `is_fixed_upfront` pre-bookings, automatic temporal exclusion of late joiners and early leavers, Admin temporal overrides, and payer self-inclusion tracking.
- **Live Net Balances & Chronological Feed:** Persistent summary header (`You are owed` / `You owe` / `Settled`) with an expandable "Who is owed vs. Who owes" breakdown and searchable, category-filtered expense feed.
- **Trip Closure & End-of-Trip Analytics (Recharts):** Admins can close a trip (`status = 'closed'`) to lock edits and reveal KPI cards, a Category Breakdown donut chart, Day-Wise Spending bar chart, Paid vs. Consumed grouped comparison chart, and a copyable Minimized Settlement Plan.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript
- **Styling & Motion:** Tailwind CSS v4 + calibrated GPU-composited CSS/WAAPI transitions (`prefers-reduced-motion` compliant)
- **Backend & Realtime:** Supabase (PostgreSQL, Row-Level Security, Auth, Realtime `postgres_changes`)
- **Client State:** Zustand (`src/store/useTripStore.ts`)
- **Charts:** Recharts (`src/components/analytics/SettlementAnalyticsDashboard.tsx`)
- **Testing:** Vitest (`src/lib/__tests__/`)

---

## Local Setup & Environment Variables

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your Supabase project credentials:

```bash
cp .env.example .env.local
```

Required variables in `.env.example`:

- `NEXT_PUBLIC_SUPABASE_URL` — Your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Your Supabase public anon key
- `SUPABASE_SERVICE_ROLE_KEY` — Optional, used only locally by `scripts/seed-demo.ts` (never exposed to browser code)

> **No Supabase keys yet?** You can still run `npm run dev` and open `/demo` directly—TripSplit automatically loads the pre-seeded Rajasthan Demo Trip in interactive local demo mode.

### 3. Apply PostgreSQL Schema, RLS Policies & Demo Seed

Run the migration and seed files in your Supabase SQL Editor (or via Supabase CLI):

1. `supabase/migrations/001_init_schema.sql` — Creates `trips`, `trip_members`, `route_stops`, `expenses`, `expense_splits`, non-recursive `SECURITY DEFINER` RLS helper functions, policies, `join_trip_by_code` RPC, and `supabase_realtime` publication entries.
2. `supabase/seed.sql` — Idempotently seeds the `Rajasthan Winter Circuit` public demo trip (`RAJ2026`).

Alternatively, run the TypeScript seed script locally with Node 22+:

```bash
node scripts/seed-demo.ts
```

### 4. Start the Development Server

```bash
npm run dev
```

Open `http://localhost:3000` in your browser and click **Explore Live Demo Trip** (`/demo`).

---

## Deterministic Financial & Sync Algorithms

All financial math resides in `src/lib/financeEngine.ts` (never floating-point display arithmetic or LLMs):

### 1. Integer Subunit Conversion (`toPaise` / `formatPaise`)

Every currency input is immediately converted to integer subunits (`amount_paise = Math.round((amount + sign * 1e-9) * 100)`). All aggregations, splits, and settlements operate strictly on safe integers and format back to currency strings only in the UI layer.

### 2. Temporal Attendance Filtering (`isMemberEligibleAtDate`, `getEligibleMembers`)

Each member carries an attendance window `[joined_at, left_at]`:

```text
Eligible(m, expenseDate) =
  (expenseDate >= m.joined_at) &&
  (m.left_at === null || expenseDate <= m.left_at)
```

- **Late joiners** (`joined_at > expenseDate`) and **early leavers** (`left_at < expenseDate`) are unchecked and excluded by default.
- **Upfront Fixed Costs (`is_fixed_upfront = true`):** Select all trip members regardless of start date.
- **Admin Override:** Admins can toggle **Admin Temporal Override** in the Quick-Add modal to manually include an excluded member.

### 3. Deterministic Odd-Amount Rounding (`calculateEqualSplit`)

When splitting `T` paise equally across `N` beneficiaries:

- Base share: `q = Math.floor(T / N)`
- Remainder: `r = T % N`
- Beneficiaries are sorted deterministically by `memberId` ascending, and the first `r` members receive `q + 1` paise while the rest receive `q` paise.
- Example: `₹100.00` (`10000` paise) split 3 ways yields `₹33.34`, `₹33.33`, `₹33.33` (`sum === 10000` exact).

### 4. Payer Self-Inclusion & Live Net Balance (`calculateMemberBalances`)

For every member `m`:

```text
NetBalance(m) = Sum(expenses paid by m) - Sum(expense_splits owed by m)
```

If a payer is included in an expense's beneficiary list, their `owed_amount_paise` is recorded in `expense_splits` (keeping per-person consumption analytics accurate) while their net debt to themselves cancels out to `0`.

### 5. Greedy Min-Cash-Flow Debt Simplification (`simplifyDebts`)

1. Partition members into **Debtors** (`NetBalance < 0`) and **Creditors** (`NetBalance > 0`), ignoring `Settled` (`0`) members.
2. Repeatedly match the largest remaining debtor `D` with the largest remaining creditor `C` (tie-breaking deterministically by `memberId` ascending).
3. Emit transfer `D pays C min(|D|, C)`, subtract from both balances, and remove whichever party reaches `0`.
4. Resolving net balances eliminates circular debts (`A -> B -> C -> A` produces `0` transactions) and guarantees at most `M - 1` transfers across `M` members.

### 6. Atomic Route Re-Indexing (`src/lib/routeUtils.ts`)

Inserting, reordering, or deleting a stop normalizes `order_index` sequentially (`0, 1, 2, ...`) and batch-upserts all affected rows in a single Supabase call backed by a `DEFERRABLE INITIALLY DEFERRED` unique constraint on `(trip_id, order_index)`.

---

## Verification & Edge-Case Coverage

Run typechecking, linting, unit tests, and production build:

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
```

Automated unit tests in `src/lib/__tests__/financeEngine.test.ts` and `src/lib/__tests__/routeUtils.test.ts` cover:
- Day-4 late joiner exclusion on Days 1–3 & Admin/upfront overrides
- Day-3 early leaver exclusion on Day 4+ expenses
- Partial subset splits (2 of 5 members) with zero impact on non-beneficiaries
- Payer self-inclusion without self-debt
- Odd-amount deterministic rounding (`₹100.00` split 3 ways) & exact split sum validation
- Circular debt simplification (`A -> B -> C -> A` -> `0` transactions) & chain reduction (`<= M - 1` transfers)
- Mid-route stop insertion and sequential index normalization
