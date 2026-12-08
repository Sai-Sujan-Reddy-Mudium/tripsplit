---
name: verify-tripsplit
description: Project-local verification skill for TripSplit (Next.js App Router + Supabase + Zustand). Use whenever verifying TypeScript/build health, deterministic financial math, PostgreSQL schema/RLS invariants, or driving live UI/E2E journeys on the Rajasthan Demo Trip and invite flows.
---

# Verify TripSplit

TripSplit is a responsive Next.js App Router web application backed by Supabase PostgreSQL + Realtime and a pure deterministic calculation module (`src/lib/financeEngine.ts`).

## Launch

1. Verify environment configuration (without exposing secrets):
   - `.env.local` may contain `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. If omitted, `/demo` automatically falls back to the in-memory Rajasthan Demo Trip (`src/lib/demoSeedData.ts`).
   - When targeting a live Supabase database, apply `supabase/migrations/*.sql` and `supabase/seed.sql` (or run `node scripts/seed-demo.ts`).
2. Run the automated verification suite (typecheck, lint, unit tests, schema checks, and production build):
   ```powershell
   node .agents/skills/verify-tripsplit/scripts/verify-static.mjs
   ```
3. Start an isolated production (or dev) server on an ephemeral port (e.g., `3100`) outside the sandbox when driving live browser UI checks:
   ```powershell
   npx next start -p 3100
   ```
   Ready signal: stdout prints `Ready in ...` and `http://127.0.0.1:3100/` returns HTTP `200` with `TripSplit` in the HTML.

## Doctor

Run this read-only preflight before driving any browser journey:

```powershell
node .agents/skills/verify-tripsplit/scripts/verify-static.mjs --doctor-only
```

And if a server is running on port `3100`, verify HTTP readiness:
- `GET http://127.0.0.1:3100/` -> `200 OK` containing `Explore Live Demo Trip`
- `GET http://127.0.0.1:3100/demo` -> `200 OK`
- `GET http://127.0.0.1:3100/join/RAJ2026` -> `200 OK`

Do not drive an instance that was not started by the active verification run.

## Drive

Drive the live web UI via the `browser` subagent (or Playwright/CDP) against `http://127.0.0.1:3100` using stable accessible roles, labels, and route paths defined in [`features/README.md`](./features/README.md):

1. [Demo Workspace & Live Balances](./features/demo-workspace-balances.md)
2. [Multi-Stop Route Planner](./features/route-planner.md)
3. [Quick-Add Expense & Temporal Splits](./features/expense-temporal-splits.md)
4. [Trip Closure & Analytics Dashboard](./features/trip-closure-analytics.md)
5. [Trip Creation & Invite Links](./features/trip-creation-invite.md)

Every interactive surface must be verified on both desktop (`>= 1280px`) and mobile web (`375px`) viewports with zero uncaught console/runtime errors.

## Evidence

Capture and retain proof outside the repository (e.g., in the conversation's artifact directory or a scratch folder outside git tracking):
- Command outputs and exit codes from `npx tsc --noEmit`, `npm test`, `npm run lint`, and `npm run build`.
- Browser state snapshots and screenshots showing both the user action (e.g., inserting a stop, toggling a temporal override, closing the trip) and the resulting updated state (e.g., re-indexed stop list, recalculated net balance pill, locked edit banner, and settlement transfers).
- When testing against live Supabase, restore the Rajasthan Demo Trip afterward (`node scripts/seed-demo.ts` or SQL `supabase/seed.sql`) so shared demo state stays clean.

## Cleanup

1. Stop only the server process/task ID launched for this verification run (never `kill` unrelated processes by image name).
2. Remove temporary scratch files inside the workspace if any were created; never delete proof artifacts in the artifact directory.

## Helpers

- [`scripts/verify-static.mjs`](./scripts/verify-static.mjs) runs:
  - `--doctor-only`: checks Node version, required files, `.env.example`, and schema/RLS invariants (`REPLICA IDENTITY FULL`, `is_trip_open`, `DEFERRABLE` route order index, non-recursive RLS helpers).
  - Full run (default): executes `--doctor-only` + `npx tsc --noEmit` + `npm run lint` + `npm test` + `npm run build`.
