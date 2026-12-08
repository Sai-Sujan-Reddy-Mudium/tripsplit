# TripSplit: Complete System Architecture, Feature List & Data Flow Specification

## 1. Problem Statement
Group trips are easy to plan in theory and chaotic to manage in practice. Itineraries get buried in chat threads, transport modes change mid-journey, friends join late or leave early, and shared expenses live in scattered notes until someone spends hours manually reconciling debts at the end.

**Objective:** Design, build, and deploy a collaborative, multi-user **web application** where a travel group can:
1. **Plan:** Build and dynamically modify a multi-stop route with distinct travel modes between consecutive legs.
2. **Collaborate:** Invite members via shareable web links/join codes with role-based permissions (`Admin` vs. `Member`) and track exact join/exit timestamps for partial-trip participants.
3. **Track:** Log shared expenses (equal or exact splits, upfront fixed costs, and day-to-day spends) with automatic eligibility filtering for late joiners and early leavers.
4. **Settle:** View live running balances throughout the trip and generate a comprehensive end-of-trip financial analysis featuring a mathematically minimized settlement plan.

---

## 2. Solution Overview
**TripSplit** is a full-stack, **responsive web application** built with **React / Next.js**, backed by **Supabase (PostgreSQL + Realtime + Auth)** and **Zustand** for low-latency browser state management. Its web UI is built with a responsive CSS grid/flexbox system so it works seamlessly on both desktop browsers (for pre-trip route planning and post-trip chart analysis) and mobile web browsers (for quick on-the-road expense entry).

Instead of treating a trip as a static list of bills, TripSplit models a trip as a **temporal, state-driven web workspace**. Every member carries an active attendance window (`joined_at` to `left_at`), every route stop carries an ordered sequence index and transit leg metadata, and every expense runs through a deterministic calculation engine (never an LLM) that enforces penny/rupee-accurate rounding and graph-based debt simplification.

---

## 3. Relational Database Schema (Data Persistence Layer)
All persistent state resides in Supabase PostgreSQL. Browser-based Zustand stores mirror these tables for instant UI rendering across open sessions.

* **`trips`**: `id`, `name`, `origin`, `destination`, `start_date`, `end_date`, `base_currency`, `join_code` (unique), `status` (`active` | `closed`), `created_by`, `created_at`
* **`trip_members`**: `id`, `trip_id`, `user_id`, `display_name`, `role` (`admin` | `member`), `joined_at` (timestamp), `left_at` (nullable timestamp), `is_active` (boolean)
* **`route_stops`**: `id`, `trip_id`, `order_index` (integer), `location_name`, `arrival_time`, `departure_time`, `stay_duration_mins`, `travel_mode_to_next` (`car` | `bus` | `train` | `flight` | `bike` | `walking` | `none`), `notes`
* **`expenses`**: `id`, `trip_id`, `title`, `amount_paise` (integer, stored in lowest currency subunit to prevent floating-point drift), `category` (`stay` | `food` | `transport` | `activities` | `shopping` | `other`), `expense_date`, `is_fixed_upfront` (boolean), `paid_by_member_id`, `split_type` (`equal` | `exact`), `created_by`, `created_at`
* **`expense_splits`**: `id`, `expense_id`, `member_id`, `owed_amount_paise` (integer)

---

## 4. Core Feature List & Functional Mechanics

### Feature 1: Trip Workspace & Temporal Membership Management
* **What it does:** Allows an organizer to initialize a trip (`name`, `origin`, `destination`, `dates`, `base_currency`), generate a unique shareable web URL/join code, manage roles (`Admin` vs. `Member`), and record when members join late or leave early.
* **How data is handled:**
  * Creating a trip writes a row to `trips` and automatically inserts the creator into `trip_members` with `role = 'admin'` and `joined_at = trip.start_date` (or current timestamp).
  * When a new user visits `/join/[join_code]` in their browser, the web app inserts them into `trip_members` with `role = 'member'` and records their exact `joined_at` timestamp.
  * When an `Admin` marks a member as having left early, `trip_members.left_at` is stamped with the exit date/time and `is_active` is set to `false`.
* **How data travels:** `trip_members` acts as the **global eligibility gatekeeper**. Whenever the Expense Tracker or Analytics Engine loads, `trip_members` is passed into the UI and calculation helpers to filter which members are active for a given expense date.

### Feature 2: Collaborative Multi-Stop Route & Transit Planner
* **What it does:** Enables the group to build an itinerary starting at `origin`, passing through any number of intermediate stops, and ending at `destination`. Users can insert stops between existing stops, reorder stops, edit metadata (`arrival_time`, `departure_time`, `duration`, `notes`), and set the `travel_mode_to_next` (`car/cab`, `bus`, `train`, `flight`, `bike`, `walking`) for every leg.
* **How data is handled:**
  * Each stop is stored in `route_stops` with an `order_index`.
  * **Mid-route insertion & reordering:** When a user inserts a stop between Stop $A$ (`order_index: 1`) and Stop $B$ (`order_index: 2`), the client recalculates clean sequential integers (`1, 2, 3...`) across the array and executes a batch `upsert` to `route_stops` within a single database transaction so concurrent edits do not corrupt sequence order.
  * Changing the travel mode on Stop $i$ updates `travel_mode_to_next`, which visually renders the connector badge between Stop $i$ and Stop $i+1$.
* **How data travels:** Route updates broadcast via Supabase Realtime (`postgres_changes` on `route_stops`) to all connected browsers' Zustand stores, immediately updating the timeline UI and feeding transit context into expense tagging.

### Feature 3: Context-Aware Quick Expense Tracker
* **What it does:** Provides a rapid, responsive web drawer/modal for logging both upfront fixed costs (e.g., pre-booked hotels, flight tickets) and on-trip expenses. Supports **Equal Splits** and **Exact Amount Splits**, auto-excludes ineligible late joiners/early leavers, and enforces exact rounding.
* **How data is handled:**
  * **Monetary Representation:** All inputs (e.g., `₹100.00`) are immediately converted into integer subunits (`10000` paise) before math operations to eliminate IEEE-754 floating-point errors.
  * **Temporal Eligibility Filter:** When the user selects an `expense_date`, the UI queries the local `trip_members` state:
    $$\text{Eligible}(m) = (\text{expense\_date} \ge m.\text{joined\_at}) \land (m.\text{left\_at} == \text{null} \lor \text{expense\_date} \le m.\text{left\_at})$$
    Ineligible members are unchecked by default. If `is_fixed_upfront` is toggled ON, all current trip members are selectable regardless of trip start date. An `Admin` can manually override checkboxes to include a late joiner in an earlier bill.
  * **Deterministic Rounding (Equal Split):** For an expense of $T$ paise split among $N$ selected beneficiaries:
    * Base share: $q = \lfloor T / N \rfloor$
    * Remainder: $r = T \pmod N$
    * Each of the $N$ beneficiaries receives $q$ paise, and the remaining $r$ single paise are distributed $1$ each to the first $r$ beneficiaries (sorted deterministically by `member_id`). Thus, $\sum \text{owed\_amount\_paise} \equiv T$ is guaranteed.
  * **Exact Split Validation:** The Save button remains disabled until $\sum_{i=1}^{N} \text{input}_i == T$.
  * **Self-Share Handling:** If the `paid_by_member_id` is also checked in the beneficiary list, their `owed_amount_paise` is still recorded in `expense_splits` so their personal consumption is accurately tracked for end-of-trip analytics, while their net debt to themselves cancels out to `0`.
* **How data travels:** Submitting the form writes atomically to `expenses` and `expense_splits`. This triggers an immediate recalculation in the **Live Balance Engine** and updates the **Activity Feed**.

### Feature 4: Live Net Balance & Status Engine
* **What it does:** Continuously computes and displays each member's real-time financial position (`You are owed ₹X` in Green, `You owe ₹X` in Red, or `Settled ₹0` in Grey with strikethrough) alongside a two-column summary ("Who owes" vs. "Who is owed").
* **How data is handled:**
  * Runs deterministically in the browser whenever `expenses` or `expense_splits` changes.
  * For every member $m$:
    $$\text{Total Paid}(m) = \sum_{e \in \text{Expenses}} (e.\text{amount} \text{ if } e.\text{paid\_by} == m)$$
    $$\text{Total Consumed}(m) = \sum_{s \in \text{Splits}} (s.\text{owed\_amount} \text{ if } s.\text{member\_id} == m)$$
    $$\text{Net Balance}(m) = \text{Total Paid}(m) - \text{Total Consumed}(m)$$
  * Positive $\text{Net Balance}(m)$ means member $m$ is owed money; negative means member $m$ owes money.
* **How data travels:** Reads from `expenses` and `expense_splits` in Zustand; outputs `memberBalances[]` directly to the Trip Header Banner, the Live Balance Drawer, and the Final Settlement Engine.

### Feature 5: End-of-Trip Analytics & Minimized Settlement Engine
* **What it does:** Triggered when the `Admin` clicks **Close Trip** (setting `trips.status = 'closed'`). Locks editing (or marks post-trip state) and renders the final analytics report and optimal debt settlement instructions.
* **How data is handled:**
  1. **KPI Aggregations:** Computes Total Trip Cost ($\sum e.\text{amount}$) and Average Per-Person Spend.
  2. **Category Breakdown:** Groups `expenses` by `category` (`stay`, `food`, `transport`, `activities`, `shopping`, `other`), summing amounts and percentages to feed a Donut/Pie chart.
  3. **Day-Wise Spending Trend:** Buckets `expenses` by calendar date (`expense_date`), summing daily totals to feed a Bar/Line trend chart.
  4. **Paid vs. Consumed Comparison:** Pairs $\text{Total Paid}(m)$ against $\text{Total Consumed}(m)$ per member for a grouped bar chart.
  5. **Debt Simplification Algorithm (Greedy Min-Cash-Flow):**
     * Separates members into **Debtors** ($\text{Net Balance} < 0$) and **Creditors** ($\text{Net Balance} > 0$).
     * Sorts Debtors ascending (most negative first) and Creditors descending (most positive first).
     * Iteratively matches the largest Debtor $D$ with the largest Creditor $C$:
       $$\text{Transfer} = \min(|D.\text{balance}|, C.\text{balance})$$
       Logs instruction: `D pays C Transfer`, updates $D.\text{balance} += \text{Transfer}$ and $C.\text{balance} -= \text{Transfer}$, and removes whichever party hits `0`.
     * This resolves circular debts ($A \to B \to C \to A$) and guarantees at most $M - 1$ transactions for $M$ members.
* **How data travels:** Consumes the complete normalized state (`trip_members`, `expenses`, `expense_splits`) and outputs visualization datasets to web chart components (e.g., Recharts) and the copyable/shareable Settlement Plan card.

---

## 5. End-to-End Web System Data Flow Diagram

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                    WEB CLIENT (Next.js / React Browser)                 │
│                                                                         │
│  ┌───────────────────┐   ┌───────────────────┐   ┌───────────────────┐  │
│  │  Route Planner UI │   │ Expense Entry UI  │   │ Analytics & Charts│  │
│  │ (Stops & Modes)   │   │ (Date/Split/Who)  │   │ (Settlement Plan) │  │
│  └─────────┬─────────┘   └─────────┬─────────┘   └─────────▲─────────┘  │
│            │                       │                       │            │
│            ▼                       ▼                       │            │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │                Zustand Client Store + Deterministic Engine        │  │
│  │  • Temporal Eligibility Filter (joined_at / left_at)              │  │
│  │  • Paise Integer Math & Remainder Rounding                        │  │
│  │  • Live Net Balance & Greedy Debt Simplification Graph            │  │
│  └─────────────────────────┬───────────────────────▲─────────────────┘  │
└────────────────────────────┼───────────────────────┼────────────────────┘
                             │                       │
                    Mutations (RPC/SQL)      Realtime Sync / Fetch
                             │                       │
                             ▼                       │
┌─────────────────────────────────────────────────────────────────────────┐
│                       CLOUD BACKEND (Supabase)                          │
│                                                                         │
│  [trips] ◄── [trip_members] ◄── [expenses] ◄── [expense_splits]         │
│     ▲                                                                   │
│     └─────── [route_stops] (Ordered sequence + travel modes)            │
└─────────────────────────────────────────────────────────────────────────┘
```

### Step-by-Step Lifecycle Walkthrough
1. **Onboarding & Sync:** User signs in (or opens `/join/[join_code]` in a web browser), fetching the trip record and subscribing to Supabase Realtime channels for `route_stops`, `trip_members`, `expenses`, and `expense_splits`.
2. **Route Mutation:** Any member adds or reorders a stop $\rightarrow$ client normalizes `order_index` $\rightarrow$ writes to `route_stops` $\rightarrow$ Realtime pushes updated stop sequence to all active trip members' browsers.
3. **Expense Creation:** User selects date and amount $\rightarrow$ Zustand filters `trip_members` by `[joined_at, left_at]` $\rightarrow$ deterministic splitter calculates integer paise shares $\rightarrow$ writes to `expenses` and `expense_splits` $\rightarrow$ Realtime broadcasts new rows $\rightarrow$ every member's Live Net Balance recalculates automatically.
4. **Trip Closure:** `Admin` clicks **Close Trip** $\rightarrow$ updates `trips.status = 'closed'` $\rightarrow$ UI switches to the End-of-Trip Analysis view, rendering category/daily charts and the minimized settlement list.

---

## 6. Deliverables & Deployment Architecture (Mandatory Requirements)
To satisfy the hackathon evaluation criteria (Sections 4.7, 7, and 8), the web application must ship with the following deliverables:

1. **Live Public Web Deployment:**
   * Hosted on **Vercel** or **Netlify** with HTTPS enabled and zero dead links.
   * **Pre-Filled Demo Trip:** Includes an accessible, seeded demo trip on the landing page (mirroring the sample multi-stop trip with a late joiner and multiple expenses) so evaluators can immediately test route editing, expense logging, and end-of-trip settlement without needing to manually create multiple accounts first.
2. **Public GitHub Repository:**
   * Complete, clean frontend/backend source code with zero hardcoded API keys or secrets.
   * **`.env.example`:** Lists all required environment variables (e.g., `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
   * **`README.md`:** Covers project overview, implemented features, tech stack, local setup steps, environment variable instructions, a clear explanation of the late-joiner/early-leaver and debt-simplification algorithms, a list of extra features, and UI screenshots.
3. **Optional Demo Video (2 Minutes):**
   * Screen recording demonstrating the live web app: creating/editing a multi-stop route, adding a late joiner, logging partial/equal/exact expenses, and closing the trip to view charts and minimized settlements.