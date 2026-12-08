import type { RouteStop, TravelMode } from "@/types/database";

export interface NewRouteStopInput {
  trip_id: string;
  location_name: string;
  arrival_time?: string | null;
  departure_time?: string | null;
  stay_duration_mins?: number | null;
  travel_mode_to_next?: TravelMode;
  notes?: string | null;
}

/**
 * Re-indexes route stops sequentially (0, 1, 2, ...) and ensures intermediate
 * legs have a valid travel mode while the final stop defaults to "none" if unset.
 */
export function normalizeRouteStops(stops: ReadonlyArray<RouteStop>): RouteStop[] {
  return stops.map((stop, index) => {
    const isLast = index === stops.length - 1;
    let travelMode = stop.travel_mode_to_next;
    if (!isLast && travelMode === "none") {
      travelMode = "car";
    } else if (isLast) {
      travelMode = "none";
    }
    return {
      ...stop,
      order_index: index,
      travel_mode_to_next: travelMode,
    };
  });
}

/**
 * Inserts a new stop immediately after `afterIndex` (use -1 to prepend at start,
 * or `stops.length - 1` to append at end) and normalizes all order_index values.
 */
export function insertRouteStopAfter(
  stops: ReadonlyArray<RouteStop>,
  afterIndex: number,
  input: NewRouteStopInput
): RouteStop[] {
  const clampedInsertIdx = Math.max(0, Math.min(stops.length, afterIndex + 1));
  const created: RouteStop = {
    id: crypto.randomUUID(),
    trip_id: input.trip_id,
    order_index: clampedInsertIdx,
    location_name: input.location_name.trim(),
    arrival_time: input.arrival_time ?? null,
    departure_time: input.departure_time ?? null,
    stay_duration_mins: input.stay_duration_mins ?? null,
    travel_mode_to_next: input.travel_mode_to_next ?? "car",
    notes: input.notes?.trim() ? input.notes.trim() : null,
  };

  const next = [...stops];
  next.splice(clampedInsertIdx, 0, created);
  return normalizeRouteStops(next);
}

/**
 * Moves a stop from `fromIndex` to `toIndex` and normalizes sequential indices.
 */
export function moveRouteStop(
  stops: ReadonlyArray<RouteStop>,
  fromIndex: number,
  toIndex: number
): RouteStop[] {
  if (
    fromIndex < 0 ||
    fromIndex >= stops.length ||
    toIndex < 0 ||
    toIndex >= stops.length ||
    fromIndex === toIndex
  ) {
    return normalizeRouteStops(stops);
  }

  const next = [...stops];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return normalizeRouteStops(next);
}

/**
 * Removes a stop by ID and re-indexes remaining stops sequentially.
 */
export function removeRouteStop(
  stops: ReadonlyArray<RouteStop>,
  stopId: string
): RouteStop[] {
  return normalizeRouteStops(stops.filter((stop) => stop.id !== stopId));
}
