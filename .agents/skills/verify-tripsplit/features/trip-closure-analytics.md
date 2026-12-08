# Trip Closure & Analytics Dashboard

Allows the Trip Admin to close a trip (locking all further route, attendance, and expense edits) and inspect total spend, per-person average, Recharts visualizations, and the minimized peer-to-peer settlement plan.

## Sub-features

- `trip-close-lock` transitions trip status to `Closed` and disables editing across all workspace tabs.
- `analytics-kpis-charts` displays Total Trip Spend, Average Per-Person Spend, Category Breakdown donut, Day-Wise Spending bar chart, and Paid vs. Consumed grouped bar chart.
- `settlement-min-cash-flow` displays minimized peer-to-peer transfers and copies a formatted summary.
- `trip-reopen` lets the Admin reopen a closed trip when further edits are required.

## How to get to it (user POV)

- Click the `Settle` tab in the Trip Workspace tab bar.

## Driving it with browser

Preconditions:

- Acting as `Aarav Mehta (admin)` on `/demo` with 8 seeded expenses totaling `₹39,000.00`.

- **Inspect Live Preview & Charts.** Click tab `Settle`. Verify KPIs show `Total Trip Spend` (`₹39,000.00`), `Average Per-Person Spend` (`₹7,800.00`), and `Minimized Transfers` (`<= 4`). Verify SVG charts render inside `Category Breakdown`, `Day-Wise Spending Trend`, and `Paid vs. Consumed Share by Member`.
- **Copy Settlement Summary.** Click `Copy Settlement Summary`. Button updates to `Copied Summary` and a success toast appears.
- **Close Trip & Verify Edit Lock.** Click `Close Trip`, then `Confirm Close & Lock`. Status badge switches to `Closed`, the locked banner appears (`This trip is closed. Route stops, attendance, and expense edits are locked.`), and `Add Expense` disappears from the header. Switch to `Route` and `Members` tabs to confirm mutation buttons are absent.
- **Restore Active State.** Return to `Settle` and click `Reopen Trip`. Status returns to `Active` and `Add Expense` reappears.

## Gotchas

- Recharts SVG animations are disabled (`isAnimationActive={false}`) so financial data renders immediately without animation delay.
- Non-admin members (`Kavya`, `Priya`) must not see the `Close Trip` or `Reopen Trip` action buttons.
