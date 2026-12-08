# TripSplit Architectural Audit, Verification & Remediation Report

**Audit Date:** 2026-12-08  
**Branch:** `main`  
**Verification Scope:** Static analysis (`/untangle-codebase`), schema/RLS checks, TypeScript (`npx tsc --noEmit`), ESLint (`npm run lint`), Vitest unit suite (`npm test`), Next.js production build (`npm run build`), and live desktop/mobile browser E2E checks against `/demo` and `/join/RAJ2026` via `.agents/skills/verify-tripsplit`.

---

## 1. PRD & Spec Compliance Matrix

| ID | Requirement / Edge Case | Status | Verification & References |
| --- | --- | --- | --- |
| **FR-1** | Trip creation (`trips/new`) assigns creator as `admin` (`joined_at = start_date`), generates unique `join_code`, and seeds initial stops | **PASS** | `src/app/trips/new/page.tsx:80-128`, `src/lib/supabase/helpers.ts:19-28` |
| **FR-1** | Shareable invite join (`/join/[join_code]`) stamps `joined_at` and supports private trips safely via RLS RPC | **FIXED** | `supabase/migrations/002_lock_closed_trips_and_rpcs.sql:48-137`, `src/app/join/[join_code]/page.tsx:55-76` (added `get_trip_preview_by_join_code` RPC so authenticated non-members can preview private trips before joining) |
| **FR-1** | Early exit (`left_at`, `is_active = false`) and Admin vs. Member permission enforcement | **FIXED** | `src/components/trip/MembersAttendancePanel.tsx:279-350`, `src/components/trip/TripWorkspace.tsx:128-130`, `src/components/expense/ExpenseFeed.tsx:189-196` (fixed unsafe `members[0]` Admin fallback, fixed `Mark Left Trip` default timestamp < `joined_at`, and enforced Acting-As role delete permissions) |
| **FR-1** | 1-click Pre-Filled Rajasthan Demo Trip (`/demo`, `RAJ2026`) without auth barriers | **PASS** | `src/app/page.tsx:100-115`, `src/app/demo/page.tsx:1-6`, `supabase/seed.sql:1-92`, `src/lib/demoSeedData.ts:1-342` |
| **FR-2** | Ordered vertical timeline (`origin -> intermediate -> destination`), mid-route stop insertion, reordering, metadata edit, delete | **PASS** | `src/components/route/RoutePlanner.tsx:156-254`, `src/lib/routeUtils.ts:17-95`, `src/lib/__tests__/routeUtils.test.ts:21-73` |
| **FR-2** | Per-leg travel mode selector (`car`, `train`, `bus`, `flight`, `bike`, `walking`) between consecutive stops | **PASS** | `src/components/route/RoutePlanner.tsx:19-29`, `src/components/route/RoutePlanner.tsx:198-206`, `supabase/migrations/001_init_schema.sql:53-54` |
| **FR-2** | Realtime sync across connected clients (`postgres_changes`) | **FIXED** | `src/store/useTripStore.ts:337-470`, `src/components/trip/TripWorkspace.tsx:79-87`, `supabase/migrations/002_lock_closed_trips_and_rpcs.sql:9-12` (fixed synchronous subscribe-before-load race and added `REPLICA IDENTITY FULL` for Realtime `DELETE` delivery) |
| **FR-3** | Quick-Add Expense Modal accessible anywhere in workspace (`equal` / `exact`, `is_fixed_upfront`, categories, `[Select All]`) | **PASS** | `src/components/expense/QuickExpenseModal.tsx:47-270`, `src/components/trip/TripWorkspace.tsx:196-205` |
| **FR-3** | Deterministic integer-paisa math (`toPaise` / `formatPaise`) | **PASS** | `src/lib/financeEngine.ts:86-113`, `src/lib/__tests__/financeEngine.test.ts:29-39` |
| **FR-4** | Persistent Live Net-Balance Header (`You are owed` / `You owe` / `Settled`) + expandable breakdown | **FIXED** | `src/components/balance/LiveBalanceHeader.tsx:8-218` (expanded `Total Trip Spend` desktop grid spacing from `sm:col-span-5` to `lg:col-span-6` after layout review) |
| **FR-4** | Chronological Expense Feed with search, category filter, and expandable per-member shares | **PASS** | `src/components/expense/ExpenseFeed.tsx:36-298` |
| **FR-5** | Trip Closure locks further route, member, and expense mutations in both UI and PostgreSQL RLS | **FIXED** | `supabase/migrations/002_lock_closed_trips_and_rpcs.sql:18-42,202-304`, `src/store/useTripStore.ts:141-151,477-918`, `src/components/analytics/SettlementAnalyticsDashboard.tsx:160-228` |
| **FR-5** | End-of-Trip Analytics (KPIs, Category Donut, Day-Wise Spend, Paid vs. Consumed Recharts, Copyable Minimized Settlement Plan) | **PASS** | `src/components/analytics/SettlementAnalyticsDashboard.tsx:66-425`, `src/lib/financeEngine.ts:408-464` |
| **Sec 5.1** | Late joiner (Day 4) excluded from Day 1–3 expenses unless Admin overrides or `is_fixed_upfront` | **PASS** | `src/lib/financeEngine.ts:119-177`, `src/components/expense/QuickExpenseModal.tsx:135-146,446-470`, `src/lib/__tests__/financeEngine.test.ts:41-69` |
| **Sec 5.2** | Early leaver (Day 3) excluded from Day 4+ expenses | **PASS** | `src/lib/financeEngine.ts:119-132`, `src/lib/__tests__/financeEngine.test.ts:71-86` |
| **Sec 5.3** | Subset split (2 of 5 members) leaves unaffected members at `0` split impact | **PASS** | `src/lib/financeEngine.ts:184-208`, `src/lib/__tests__/financeEngine.test.ts:88-115` |
| **Sec 5.4** | Payer included in split records consumption without creating self-debt | **PASS** | `src/lib/financeEngine.ts:265-309`, `src/lib/__tests__/financeEngine.test.ts:117-159` |
| **Sec 5.5** | Odd amount (`₹100.00` split 3 ways) rounds deterministically to `₹33.34`, `₹33.33`, `₹33.33` | **PASS** | `src/lib/financeEngine.ts:184-208`, `src/lib/__tests__/financeEngine.test.ts:161-194` |
| **Sec 5.6** | Circular debts (`A -> B -> C -> A`) simplify to `0` transactions; general graphs `<= M - 1` transfers | **PASS** | `src/lib/financeEngine.ts:338-401`, `src/lib/__tests__/financeEngine.test.ts:196-249` |
| **Sec 5.7** | Mid-route stop insertion re-indexes stops cleanly (`0, 1, 2, 3...` / `1..4` UI) via deferrable unique constraint | **PASS** | `src/lib/routeUtils.ts:17-60`, `supabase/migrations/001_init_schema.sql:56`, `src/lib/__tests__/routeUtils.test.ts:21-38` |
| **Sec 5.8** | Atomic expense + split creation and concurrent route updates | **FIXED** | `supabase/migrations/002_lock_closed_trips_and_rpcs.sql:139-200`, `src/store/useTripStore.ts:425-440,837-870` (added atomic `create_expense_with_splits` RPC and guarded Realtime `expenses` INSERT handler against wiping splits) |

---

## 2. Codebase Health Summary (`/untangle-codebase` Findings)

### Dependency Topology & Separation of Concerns
- **Domain & Math Core (`src/lib/`):** `financeEngine.ts`, `routeUtils.ts`, `dateUtils.ts`, and `demoSeedData.ts` form a clean, framework-agnostic layer importing only `src/types/database.ts`. Zero circular dependencies exist across `src/` or `scripts/`.
- **State & Sync Layer (`src/store/useTripStore.ts`):** Single normalized Zustand store mediating all reads, optimistic/confirmed writes, toast notifications, and Supabase Realtime `postgres_changes` subscriptions.
- **UI Layer (`src/app/**`, `src/components/**`):** Feature-grouped (`analytics/`, `balance/`, `expense/`, `route/`, `trip/`, `ui/`). Components consume selectors from `useTripStore` and pure helpers from `src/lib/`.

### Architectural Cleanup Completed in Phase 3
1. **Eliminated Realtime Subscription Race:** Separated `loadTrip` and `subscribeToTrip` into distinct effects in `TripWorkspace.tsx:79-87` and reset `isOfflineDemo: false` on `loadTrip` start (`useTripStore.ts:201`) so stale offline demo flags never suppress live Realtime sockets.
2. **Hardened PostgreSQL RLS & Realtime `DELETE`s:** Added `supabase/migrations/002_lock_closed_trips_and_rpcs.sql` enforcing `is_trip_open` on all write policies, `REPLICA IDENTITY FULL` on all 4 child tables, `get_trip_preview_by_join_code` for non-member invite previews, and `create_expense_with_splits` for single-transaction expense persistence.
3. **Centralized Duplicated Datetime Logic & Fixed Early-Exit Defaults:** Consolidated 5 copy-pasted datetime helpers into `src/lib/dateUtils.ts` and clamped `Mark Left Trip` default timestamps to `>= member.joined_at`.
4. **Removed Dead Boilerplate:** Deleted unused `src/lib/supabase/server.ts` (0 callers).

### Verification Metrics (Post-Fix)
- `npx tsc --noEmit`: **PASS** (0 errors)
- `npm run lint`: **PASS** (0 errors, 0 warnings)
- `npm test`: **PASS** (3 test files, 16 tests passing: `financeEngine.test.ts`, `routeUtils.test.ts`, `dateUtils.test.ts`)
- `npm run build`: **PASS** (7/7 routes built; First Load JS: `/` `110 kB`, `/demo` & `/trips/[id]` `344 kB`)
- Live Browser Re-Verification (`http://127.0.0.1:3100`): **PASS** (0 console errors across desktop and `375x812` mobile viewports)

---

## 3. Unresolved Issues / Polish Opportunities

1. **Mobile (`375x812`) 4-Tab Horizontal Crowding:** In `TripWorkspace.tsx:231`, `grid-cols-4` gives all four tabs identical column widths (`~79.7px` at 375px), leaving `Expenses (8)` visually tight (~1–2px) against the `Members (5)` icon while `Settle` has unused horizontal padding. Switching to proportional flex sizing or omitting parenthetical counts below `380px` would add breathing room while preserving the `clip-path` tab indicator.
2. **Heavy Chart Bundle on Workspace Initial Load:** `SettlementAnalyticsDashboard.tsx` statically imports `recharts`, raising First Load JS on `/demo` and `/trips/[id]` to `344 kB`. Lazy-loading `SettlementAnalyticsDashboard` via `next/dynamic` (only fetched when opening the `Settle` tab or closing the trip) would shave ~140+ kB off initial workspace hydration.
3. **Concurrent Route Stop Reordering Last-Write-Wins:** Although `route_stops` uses a `DEFERRABLE INITIALLY DEFERRED` unique index and single-call batch `upsert`, two travelers simultaneously moving different stops still execute last-write-wins overwrites. Adding a trip-level `route_version` optimistic lock check in a batch reorder RPC would reject stale edits cleanly.
4. **Offline Demo State Volatility & Multi-Tab Realtime CI Coverage:** When `.env.local` has no Supabase keys or `seed.sql` hasn't been applied, `Offline Demo` edits live purely in Zustand memory and reset on reload (`localStorage` persistence is intentionally omitted to mirror DB state). Additionally, while single-session E2E flows were verified live, automated multi-browser-context Playwright Realtime sync tests (Tab A mutates -> Tab B updates via WebSocket) are not yet scripted in CI.
5. **Remote Migration Application Requirement:** Environments that already ran `supabase/migrations/001_init_schema.sql` must also apply `supabase/migrations/002_lock_closed_trips_and_rpcs.sql` in Supabase SQL Editor / CLI to activate database-level closed-trip locks, `REPLICA IDENTITY FULL`, and the new RPCs.

---

## 4. Recommended Skills to Install

Discovered and verified via `/find-skills` (`npx -y skills find`) against the unresolved gaps in Section 3:

1. **`supabase/agent-skills@supabase-postgres-best-practices`** *(513.1K installs — Official `supabase/agent-skills`)*
   - **Command:** `npx skills add supabase/agent-skills@supabase-postgres-best-practices`
   - **Reference:** https://skills.sh/supabase/agent-skills/supabase-postgres-best-practices
   - **Why it fits TripSplit:** Directly addresses Section 3 items #3 & #5—optimizing `SECURITY DEFINER` RPCs, designing optimistic concurrency version checks on `route_stops`, and auditing RLS query plans and connection behavior.

2. **`vercel-labs/agent-skills@vercel-react-best-practices`** *(970.7K installs — Official `vercel-labs/agent-skills`)*
   - **Command:** `npx skills add vercel-labs/agent-skills@vercel-react-best-practices`
   - **Reference:** https://skills.sh/vercel-labs/agent-skills/vercel-react-best-practices
   - **Why it fits TripSplit:** Directly addresses Section 3 item #2—splitting Recharts out of the initial workspace bundle via `next/dynamic`, eliminating client waterfalls, and minimizing Zustand selector re-renders.

3. **`vercel-labs/agent-skills@web-design-guidelines`** *(956.9K installs — Official `vercel-labs/agent-skills`)*
   - **Command:** `npx skills add vercel-labs/agent-skills@web-design-guidelines`
   - **Reference:** https://skills.sh/vercel-labs/agent-skills/web-design-guidelines
   - **Why it fits TripSplit:** Directly addresses Section 3 item #1—auditing tight `375px` mobile tab spacing, focus trapping inside `QuickExpenseModal`, keyboard navigation across ARIA tablists, and contrast/typography polish.

4. **`currents-dev/playwright-best-practices-skill@playwright-best-practices`** *(117.6K installs)*
   - **Command:** `npx skills add currents-dev/playwright-best-practices-skill@playwright-best-practices`
   - **Reference:** https://skills.sh/currents-dev/playwright-best-practices-skill/playwright-best-practices
   - **Why it fits TripSplit:** Directly addresses Section 3 item #4—structuring deterministic two-context Playwright E2E suites to verify live Supabase Realtime sync (`route_stops`, `expenses`, `DELETE` events) across concurrent tabs in CI.

5. **`yoanbernabeu/supabase-pentest-skills@supabase-audit-rls`** *(1.3K installs)*
   - **Command:** `npx skills add yoanbernabeu/supabase-pentest-skills@supabase-audit-rls`
   - **Reference:** https://skills.sh/yoanbernabeu/supabase-pentest-skills/supabase-audit-rls
   - **Why it fits TripSplit:** Complements `verify-tripsplit` by systematically probing PostgreSQL RLS boundaries (`anon` vs. authenticated non-members vs. `is_demo = true` vs. closed-trip locks and RPC privilege exposure).
