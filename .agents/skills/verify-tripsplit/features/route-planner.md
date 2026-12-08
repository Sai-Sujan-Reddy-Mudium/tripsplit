# Multi-Stop Route Planner

Manages an ordered vertical itinerary from Origin to Destination, allowing arbitrary intermediate stop insertion, stop reordering, metadata updates, and per-leg travel mode selection.

## Sub-features

- `route-insert-mid` inserts a stop cleanly between two existing stops and re-indexes sequentially (`1, 2, 3, ...`).
- `route-reorder` moves a stop up or down and updates leg connectors without losing order.
- `route-travel-mode` switches transit mode (`Car / Cab`, `Train`, `Bus`, `Flight`, `Bike`, `Walk`) between consecutive legs.
- `route-edit-delete` edits stop timing/notes and deletes a stop with gapless re-indexing.

## How to get to it (user POV)

- Open `/demo` or `/trips/[id]`, where the `Route` tab is selected by default.

## Driving it with browser

Preconditions:

- Trip workspace is loaded and trip status is `Active`.
- Baseline stops are `Delhi`, `Jaipur`, `Ajmer`, `Pushkar`, `Udaipur`.

- **Insert Stop Between Stop 2 and Stop 3.** Between `Jaipur` and `Ajmer`, click `Insert Stop Here`. Fill `Location Name` with `Kishangarh`, select `Bus`, and click `Insert Stop`. The timeline updates to 6 stops (`Delhi`, `Jaipur`, `Kishangarh`, `Ajmer`, `Pushkar`, `Udaipur`) numbered `1` through `6`.
- **Switch Transit Mode.** On the leg below `Kishangarh`, click `Train`. The `Train` button adopts the active teal highlight.
- **Reorder Stop.** Click `Move Kishangarh up`. `Kishangarh` swaps cleanly above `Jaipur` with sequential numbering `1..6`.
- **Delete Test Stop.** Click `Delete Kishangarh`. The timeline returns cleanly to 5 stops numbered `1` through `5`.

## Gotchas

- Route stop moves trigger WAAPI FLIP animations on `transform`; wait ~260ms after clicking reorder before capturing a settled screenshot.
- When `status === 'closed'`, all add, insert, move, edit, delete, and travel-mode controls must be hidden or disabled.
