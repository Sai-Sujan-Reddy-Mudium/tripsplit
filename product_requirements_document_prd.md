# Product Requirements Document (PRD): TripSplit

## 1. Product Overview
**TripSplit** is a collaborative, multi-user **responsive web application** (Next.js / React + Supabase) designed to plan multi-stop group trips, manage dynamic attendance (late joiners and early leavers), track shared expenses in real time, and compute mathematically minimized end-of-trip settlements.

### Target Deliverables
1. **Live Public Web URL** (deployed on Vercel/Netlify) with an immediately accessible **Pre-Filled Demo Trip** on the landing page so evaluators can test all flows without creating multiple accounts.
2. **Public GitHub Repository** containing complete source code, `.env.example`, and a thorough `README.md` documenting setup, architecture, late-joiner/early-leaver filtering, debt simplification math, and extra features.

---

## 2. Tech Stack & Architecture
* **Framework:** Next.js (App Router) with TypeScript & Tailwind CSS.
* **Backend & Persistence:** Supabase (PostgreSQL + Supabase Auth + Supabase Realtime).
* **Client State:** Zustand (normalized client store synchronized with Supabase Realtime).
* **Charts & Data Visualization:** Recharts (responsive containers for category pie/donut charts, day-wise spend bar/line charts, and paid-vs-consumed comparisons).
* **Motion & Micro-interactions:** Motion (`framer-motion`) / CSS transitions governed by the `/animate` UI skill.

---

## 3. Database Schema (Supabase PostgreSQL)
Implement via SQL migration with Row-Level Security (RLS) policies allowing authenticated trip members (and demo-trip visitors) to read/write trip data:

1. **`trips`**
   * `id` (uuid, PK)
   * `name` (text, not null)
   * `origin` (text, not null)
   * `destination` (text, not null)
   * `start_date` (date, not null)
   * `end_date` (date, not null)
   * `base_currency` (text, default `'INR'`)
   * `join_code` (text, unique, not null)
   * `status` (text, `'active' | 'closed'`, default `'active'`)
   * `is_demo` (boolean, default `false`)
   * `created_by` (uuid, references `auth.users`)
   * `created_at` (timestamptz, default `now()`)

2. **`trip_members`**
   * `id` (uuid, PK)
   * `trip_id` (uuid, FK -> `trips.id` on delete cascade)
   * `user_id` (uuid, nullable FK -> `auth.users`)
   * `display_name` (text, not null)
   * `role` (text, `'admin' | 'member'`, default `'member'`)
   * `joined_at` (timestamptz, not null, default `now()`)
   * `left_at` (timestamptz, nullable)
   * `is_active` (boolean, default `true`)

3. **`route_stops`**
   * `id` (uuid, PK)
   * `trip_id` (uuid, FK -> `trips.id` on delete cascade)
   * `order_index` (integer, not null)
   * `location_name` (text, not null)
   * `arrival_time` (timestamptz, nullable)
   * `departure_time` (timestamptz, nullable)
   * `stay_duration_mins` (integer, nullable)
   * `travel_mode_to_next` (text, `'car' | 'bus' | 'train' | 'flight' | 'bike' | 'walking' | 'none'`, default `'car'`)
   * `notes` (text, nullable)

4. **`expenses`**
   * `id` (uuid, PK)
   * `trip_id` (uuid, FK -> `trips.id` on delete cascade)
   * `title` (text, not null)
   * `amount_paise` (bigint, not null — stored strictly as integer currency subunits)
   * `category` (text, `'stay' | 'food' | 'transport' | 'activities' | 'shopping' | 'other'`)
   * `expense_date` (timestamptz, not null)
   * `is_fixed_upfront` (boolean, default `false`)
   * `paid_by_member_id` (uuid, FK -> `trip_members.id`)
   * `split_type` (text, `'equal' | 'exact'`, default `'equal'`)
   * `created_by` (uuid, nullable)
   * `created_at` (timestamptz, default `now()`)

5. **`expense_splits`**
   * `id` (uuid, PK)
   * `expense_id` (uuid, FK -> `expenses.id` on delete cascade)
   * `member_id` (uuid, FK -> `trip_members.id`)
   * `owed_amount_paise` (bigint, not null)

---

## 4. Functional Requirements & User Stories

### FR-1: Trip Management & Attendance Windows
* **Create Trip:** Any signed-in user can create a trip (`name`, `origin`, `destination`, `start_date`, `end_date`, `base_currency`). Creator becomes `admin` in `trip_members` with `joined_at = start_date`.
* **Invite & Join:** Generate a shareable URL (`/join/[join_code]`) and copyable code. Joining mid-trip creates a `trip_members` record with `role = 'member'` and `joined_at = now()` (or user-selected join date for simulation/testing).
* **Early Exit:** `Admin` can mark any member as "Left Trip" with a specific `left_at` timestamp (`is_active = false`).
* **Demo Mode:** Provide a 1-click **"Explore Live Demo Trip"** button on the homepage that opens a pre-seeded multi-stop trip (e.g., *Rajasthan Trip: Delhi $\to$ Jaipur $\to$ Ajmer $\to$ Pushkar $\to$ Udaipur*) with a late joiner and sample expenses.

### FR-2: Multi-Stop Route & Transit Planner
* **Dynamic Stops:** Render an ordered vertical timeline from `origin` through intermediate stops to `destination`.
* **CRUD & Reordering:** Users can add a stop at the end, **insert a stop between any two existing stops**, edit stop details (`arrival_time`, `departure_time`, `stay_duration_mins`, `notes`), delete a stop, or reorder stops.
* **Travel Modes:** Between every consecutive stop $i$ and $i+1$, display an interactive transit selector supporting: `car/cab`, `bus`, `train`, `flight`, `bike/two-wheeler`, and `walking`.
* **Realtime Sync:** Changes to `route_stops` broadcast via Supabase Realtime to all open trip tabs without requiring manual page reloads.

### FR-3: Expense Tracking & Temporal Splitting Engine
* **Quick Expense Modal/Drawer:** Accessible from anywhere inside a trip workspace. Inputs: `title`, `amount`, `category` (`stay`, `food`, `transport`, `activities`, `shopping`, `other`), `expense_date`, `is_fixed_upfront` toggle, `paid_by_member_id`, `split_type` (`equal` | `exact`), and beneficiary checkboxes (with a `[Select All]` toggle).
* **Late Joiner & Early Leaver Rule:**
  * By default, when `expense_date` is selected, only members where `joined_at <= expense_date` AND (`left_at IS NULL` OR `left_at >= expense_date`) are auto-selected.
  * If `is_fixed_upfront` is checked (e.g., pre-booked hotel), all active members at trip start are selected by default.
  * `Admin` users can manually check/uncheck any member to override temporal defaults.
* **Deterministic Penny/Paise Rounding:**
  * Convert amount to integer subunits (`amount_paise = Math.round(amount * 100)`).
  * For `equal` split across $N$ beneficiaries: `base = Math.floor(amount_paise / N)`, `remainder = amount_paise % N`. Sort selected beneficiaries deterministically by `member.id` ascending and add `+1` paisa to the first `remainder` members.
  * For `exact` split: Validate that $\sum \text{splits} === \text{amount\_paise}$ before enabling submission.
* **Self-Inclusion Rule:** If the payer is included in the split, record their `owed_amount_paise` in `expense_splits` (so their consumption stats are accurate), while their net debt to themselves cancels out to `0`.

### FR-4: Live Running Balances
* Display a persistent summary header and expandable breakdown inside the trip workspace:
  * High-contrast net status card per member: Green (`Owed ₹X`), Red (`Owes ₹X`), or Grey with strikethrough (`Settled ₹0`).
  * Formula: $\text{Net}(m) = \sum \text{Paid}(m) - \sum \text{Consumed}(m)$.

### FR-5: End-of-Trip Closure, Analytics & Settlement Plan
* **Close Trip Action:** `Admin` clicks **Close Trip** (`status = 'closed'`).
* **Analytics Dashboard:**
  1. **Summary KPIs:** Total Trip Spend and Average Per-Person Spend.
  2. **Category Breakdown Chart:** Donut/Pie chart across the 6 categories.
  3. **Day-Wise Spending Trend:** Bar/Line chart of total spend per trip day.
  4. **Paid vs. Consumed Chart:** Grouped bar chart comparing how much each member paid out-of-pocket vs. their actual consumption share.
* **Minimized Settlement Plan:** Execute a deterministic Greedy Min-Cash-Flow algorithm to resolve circular debts ($A \to B \to C \to A$) into the minimum possible peer-to-peer transfers (`Debtor pays Creditor ₹Amount`). Include a "Copy Settlement Summary" button.

---

## 5. Edge Cases Checklist (Must Pass Automated & Manual QA)
- [ ] Member joins on Day 4 $\to$ excluded from Day 1–3 expenses unless Admin overrides.
- [ ] Member leaves on Day 3 $\to$ excluded from Day 4+ expenses.
- [ ] Expense split among a subset (e.g., 2 of 5 members) $\to$ unaffected members have `0` split impact.
- [ ] Payer is included in the beneficiary list $\to$ payer's share reduces what others owe them; never owes themselves.
- [ ] Odd amount (e.g., `₹100` split 3 ways) $\to$ splits are `₹33.34`, `₹33.33`, `₹33.33` (sum equals `₹100.00` exact).
- [ ] Circular debts (`A owes B 500`, `B owes C 500`, `C owes A 500`) $\to$ simplified to `0` transactions.
- [ ] Inserting a route stop between Stop 2 and Stop 3 $\to$ re-indexes stops cleanly (`1, 2, 3, 4`) for all connected clients.