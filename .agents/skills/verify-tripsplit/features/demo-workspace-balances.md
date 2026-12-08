# Demo Workspace & Live Balances

Opens the pre-seeded Rajasthan Winter Circuit demo trip in 1 click without authentication barriers, switches between traveler perspectives, and inspects live running net balances and the chronological expense feed.

## Sub-features

- `demo-entry` opens `/demo` directly from the homepage CTA.
- `acting-as-switch` switches active traveler perspective (`Admin` vs `Member`) and updates the net-balance status pill.
- `balance-breakdown` expands the "Who Is Owed" vs "Who Owes" ledger breakdown.
- `expense-feed-filter` filters the chronological feed by category and search query and expands per-member split shares.

## How to get to it (user POV)

- Click the `Explore Live Demo Trip` link on `/` (`http://127.0.0.1:3100/`).
- Navigate directly to `/demo`.

## Driving it with browser

Preconditions:

- TripSplit server is running cleanly at `http://127.0.0.1:3100`.
- Demo trip has 5 members, 5 route stops, and 8 seeded expenses totaling `₹39,000.00`.

- **Open Demo Trip.** On `/`, click link `Explore Live Demo Trip`. URL transitions to `/demo`, heading reads `Rajasthan Winter Circuit`, and `Total Trip Spend` shows `₹39,000.00`.
- **Switch Active Traveler.** Select `Kavya Nair (Late Joiner) (member)` in the `Acting as trip member` select control. The net status banner updates immediately to Kavya's net status without page reload and hides Admin-only controls in the `Members` tab.
- **Expand All Balances.** Click button `All Balances`. Two panels appear: `Who Is Owed` and `Who Owes`, with `Paid` and `Share` figures summing cleanly across the group.
- **Inspect Expense Splits.** Switch to tab `Expenses (8)`, filter by `Activities`, and click `Toggle split details for Lake Pichola Boat Ride (3-Person Subset)`. The split shares display `₹833.34`, `₹833.33`, and `₹833.33` summing to `₹2,500.00`.

## Gotchas

- If `.env.local` points to a Supabase project where `supabase/seed.sql` was not applied yet, `/demo` gracefully falls back to `Offline Demo` mode using `src/lib/demoSeedData.ts`; check the header badge (`Live Demo` vs `Offline Demo`) before asserting database persistence across reloads.
- Keep `Acting as` set back to `Aarav Mehta (admin)` before running Admin-only tests (`Close Trip`, `Admin Temporal Override`, `Mark Left Trip`).
