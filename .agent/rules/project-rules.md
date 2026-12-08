# Engineering & Agent Execution Rules (`rules.md`)

## 1. Core Architectural Mandates
1. **Responsive Web Application Only:** Build a Next.js (App Router) + TypeScript + Tailwind CSS web application. Never generate React Native, Expo, or native mobile-only APIs. Ensure layouts adapt cleanly from 375px mobile web viewports to 1440px desktop screens.
2. **100% Deterministic Financial Math:** NEVER use an LLM or floating-point arithmetic (`Number` decimals) for money calculations. All currency amounts MUST be converted to integer subunits (`amount_paise = Math.round(val * 100)`) immediately upon input and formatted back to currency strings only at the UI display layer.
3. **Single Source of Truth for Math:** Place all temporal eligibility checks, equal/exact split rounding, net balance aggregations, and greedy debt simplification functions inside a pure, unit-testable module: `src/lib/financeEngine.ts`.

## 2. Database & State Synchronization Rules
1. **Atomic Route Reordering:** Whenever a stop is added mid-route, deleted, or reordered, normalize `order_index` sequentially (`0, 1, 2...`) on the client and batch-upsert all affected rows in a single Supabase call so concurrent edits never leave duplicate or gapped indices.
2. **Realtime Subscriptions:** Subscribe to Supabase `postgres_changes` for `route_stops`, `trip_members`, `expenses`, and `expense_splits` scoped to `trip_id`. Merge incoming payloads cleanly into the Zustand store without full-page reloads.
3. **Security & Secrets:** Never hardcode Supabase URLs, keys, or third-party API keys. Always read from `process.env.NEXT_PUBLIC_*` and maintain an up-to-date `.env.example` file in the repository root.

## 3. UI, UX & Motion Rules (`/animate` Integration)
1. **Invoke `/animate` for All Interactive Motion:** Before adding animations to modals, drawers, route stop reordering, tab indicators, or settlement cards, invoke the `/animate` skill to determine whether motion adds clarity, select the right primitive (CSS transitions vs. Motion), and apply calibrated `ease-out` curves (`150ms–300ms`).
2. **Strict Animation Constraints:**
   * Never animate layout-thrashing properties (`width`, `height`, `top`, `left`); animate GPU-composited properties (`transform`, `opacity`).
   * Keep all transitions interruptible and strictly respect `prefers-reduced-motion`.
   * Do not animate static data tables or chart initial renders in ways that delay reading financial numbers.
3. **Mandatory UI States:** Every async view (Trip Workspace, Route Timeline, Expense Feed, Analytics Dashboard) MUST implement explicit loading skeletons, helpful empty states with primary CTAs, and non-blocking error toast notifications.

## 4. Verification & Deliverables Checklist
Before marking any milestone complete, verify:
1. `npm run build` passes with zero TypeScript or ESLint errors.
2. Unit tests in `src/lib/__tests__/financeEngine.test.ts` pass for: odd-number rounding, late joiners, early leavers, self-inclusion, and circular debt simplification.
3. The pre-filled Demo Trip loads in 1 click without authentication barriers.
4. `README.md` accurately documents setup steps, environment variables, architecture, and the deterministic financial algorithms.