import { describe, expect, it } from "vitest";
import { getDefaultTripDatetimeLocal } from "@/lib/dateUtils";

describe("dateUtils", () => {
  it("clamps early-exit default datetime to at least member.joined_at", () => {
    const result = getDefaultTripDatetimeLocal("2026-12-10", "2026-12-16", {
      defaultTime: "18:00",
      minIso: "2026-12-13T10:00:00Z",
    });

    expect(Date.parse(result)).toBeGreaterThanOrEqual(
      Date.parse("2026-12-13T10:00:00Z")
    );
  });

  it("clamps dates before trip start to startDate at defaultTime", () => {
    const result = getDefaultTripDatetimeLocal("2099-05-01", "2099-05-07", {
      defaultTime: "12:00",
    });

    expect(result).toBe("2099-05-01T12:00");
  });
});
