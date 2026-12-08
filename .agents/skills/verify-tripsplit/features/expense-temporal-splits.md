# Quick-Add Expense & Temporal Splits

Logs shared expenses using integer-paisa math with Equal or Exact splits, enforcing late-joiner and early-leaver attendance windows, Admin overrides, odd-paisa rounding, and payer self-inclusion.

## Sub-features

- `expense-late-joiner` auto-excludes Day-4 joiner Kavya on Day 1–3 expenses unless Admin override or upfront cost is enabled.
- `expense-early-leaver` auto-excludes Day-3 leaver Dev on Day 4+ expenses.
- `expense-odd-rounding` splits `₹100.00` across 3 members as `₹33.34`, `₹33.33`, `₹33.33`.
- `expense-exact-validation` disables `Save Expense` until exact split inputs sum strictly to the expense total.
- `expense-self-inclusion` includes payer consumption without creating self-debt.

## How to get to it (user POV)

- Click `Add Expense` in the top workspace header or `Log Expense` inside the `Expenses` tab.

## Driving it with browser

Preconditions:

- Acting as `Aarav Mehta (admin)` on an `Active` trip.

- **Test Late Joiner Exclusion & Odd Rounding.** Click `Add Expense`. Enter title `Odd Chai Test`, amount `100`, `Paid By` = `Aarav Mehta`, and date `2026-12-11T12:00` (Day 2). Verify `Kavya Nair (Late Joiner)` is unchecked and labeled `Joined 13 Dec`. Uncheck `Dev Kapoor` so 3 members (`Aarav`, `Priya`, `Rohan`) remain checked. Verify live Equal Split preview displays `₹33.34`, `₹33.33`, `₹33.33`. Click `Save Expense`.
- **Verify Self-Inclusion & Live Net Balance.** Confirm `Expenses` tab count increments and `Total Trip Spend` rises by `₹100.00` to `₹39,100.00`, while Aarav's net balance increases by `+₹66.66` (not `+₹100.00`, proving self-share deduction).
- **Test Exact Split Validation.** Open `Add Expense`, enter title `Exact Split Guard`, amount `500`, switch to `Exact Split`, enter `200` for one member and `100` for another. Verify `Remaining to assign: ₹200.00` warning appears and `Save Expense` is disabled until the remaining `200` is assigned.
- **Test Early Leaver & Admin Override.** Set date to `2026-12-14T12:00` (Day 5). Verify `Dev Kapoor (Left Early)` is unchecked and disabled with `Left 12 Dec`, and `Kavya Nair` is checked. Toggle `Admin Temporal Override` ON and verify Dev's checkbox becomes enabled. Click `Cancel` to discard the draft.

## Gotchas

- `datetime-local` input values use local browser timezone; ensure Day 2 (`2026-12-11T12:00`) and Day 5 (`2026-12-14T12:00`) stay cleanly inside those calendar days regardless of TZ offset.
- Delete temporary test expenses (`Odd Chai Test`) during cleanup so demo totals return to `₹39,000.00`.
