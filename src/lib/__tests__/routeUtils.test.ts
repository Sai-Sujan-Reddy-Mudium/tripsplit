import { describe, expect, it } from "vitest";
import {
  insertRouteStopAfter,
  moveRouteStop,
  removeRouteStop,
} from "@/lib/routeUtils";
import type { RouteStop } from "@/types/database";

function makeStop(id: string, index: number, name: string): RouteStop {
  return {
    id,
    trip_id: "trip-1",
    order_index: index,
    location_name: name,
    arrival_time: null,
    departure_time: null,
    stay_duration_mins: 120,
    travel_mode_to_next: "car",
    notes: null,
  };
}

describe("routeUtils", () => {
  it("inserts an intermediate stop between Stop 2 and Stop 3 and re-indexes cleanly", () => {
    const initial: RouteStop[] = [
      makeStop("s1", 0, "Delhi"),
      makeStop("s2", 1, "Jaipur"),
      { ...makeStop("s3", 2, "Udaipur"), travel_mode_to_next: "none" },
    ];

    const updated = insertRouteStopAfter(initial, 1, {
      trip_id: "trip-1",
      location_name: "Pushkar",
      travel_mode_to_next: "bus",
    });

    expect(updated.map((s) => s.location_name)).toEqual([
      "Delhi",
      "Jaipur",
      "Pushkar",
      "Udaipur",
    ]);
    expect(updated.map((s) => s.order_index)).toEqual([0, 1, 2, 3]);
    expect(updated[3].travel_mode_to_next).toBe("none");
  });

  it("reorders stops and normalizes indices sequentially", () => {
    const initial: RouteStop[] = [
      makeStop("s1", 0, "Delhi"),
      makeStop("s2", 1, "Jaipur"),
      { ...makeStop("s3", 2, "Ajmer"), travel_mode_to_next: "none" },
    ];

    const moved = moveRouteStop(initial, 2, 1);
    expect(moved.map((s) => s.location_name)).toEqual([
      "Delhi",
      "Ajmer",
      "Jaipur",
    ]);
    expect(moved.map((s) => s.order_index)).toEqual([0, 1, 2]);
    expect(moved[1].travel_mode_to_next).toBe("car");
    expect(moved[2].travel_mode_to_next).toBe("none");
  });

  it("removes a stop and re-indexes remaining stops without gaps", () => {
    const initial: RouteStop[] = [
      makeStop("s1", 0, "Delhi"),
      makeStop("s2", 1, "Jaipur"),
      { ...makeStop("s3", 2, "Udaipur"), travel_mode_to_next: "none" },
    ];

    const afterDelete = removeRouteStop(initial, "s2");
    expect(afterDelete.map((s) => s.location_name)).toEqual([
      "Delhi",
      "Udaipur",
    ]);
    expect(afterDelete.map((s) => s.order_index)).toEqual([0, 1]);
  });
});
