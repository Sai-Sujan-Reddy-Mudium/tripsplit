# TripSplit Verification Feature Map

This directory is the maintained source for verifying TripSplit's user-facing flows. Read this index before driving the app, then execute each mapped feature recipe.

## Baseline Preconditions

- Launch TripSplit on an isolated local port (default `http://127.0.0.1:3100`) using `npx next start -p 3100` after `npm run build`.
- Ensure `node .agents/skills/verify-tripsplit/scripts/verify-static.mjs --doctor-only` passes.
- Baseline seeded demo data is the **Rajasthan Winter Circuit** (`RAJ2026`, `Delhi -> Jaipur -> Ajmer -> Pushkar -> Udaipur`, 5 members including Day-4 late joiner `Kavya Nair` and Day-3 early leaver `Dev Kapoor`, 8 expenses totaling `₹39,000.00`).
- Never drive an instance on a shared port that was not launched by the current verification run.

## Driving Conventions

- Prefer accessible roles, labels, and explicit text (`getByRole`, `getByLabel`, ARIA attributes) over fragile CSS selectors or coordinates.
- Verify both desktop (`1440x900`) and mobile web (`375x812`) viewports.
- Restore demo state (`supabase/seed.sql` or `node scripts/seed-demo.ts`, or reload `/demo` in offline mode) after destructive mutation checks.

## Proof and Skip Reporting

- Capture the user action and the resulting updated UI state (not only an initial load screenshot).
- Record exact commands, exit codes, and browser console errors alongside each verification pass.
- Report any blocked/unreachable path (e.g., private trip creation requiring authenticated Supabase credentials when running offline) explicitly with the unmet precondition; never weaken a journey to pass.

## Feature Entry Contract

Each feature file begins with an H1 title and summary paragraph, followed by four H2 sections in order:
1. `Sub-features`
2. `How to get to it (user POV)`
3. `Driving it with browser`
4. `Gotchas`

## Features

- [Demo Workspace & Live Balances](./demo-workspace-balances.md) — 1-click demo entry, Acting-As role switching, live net-balance pill updates, and chronological expense feed inspection.
- [Multi-Stop Route Planner](./route-planner.md) — Mid-route stop insertion, up/down reordering, metadata editing, and per-leg travel mode updates.
- [Quick-Add Expense & Temporal Splits](./expense-temporal-splits.md) — Equal/Exact splits, late-joiner/early-leaver filtering, Admin temporal override, odd-paisa rounding, and payer self-inclusion.
- [Trip Closure & Analytics Dashboard](./trip-closure-analytics.md) — Admin trip closure lock, Recharts category/daily/paid-vs-consumed visualizations, and minimized settlement plan copy.
- [Trip Creation & Invite Links](./trip-creation-invite.md) — Creating trips, joining via `/join/[join_code]`, role toggling, and marking early exits (`left_at`).
