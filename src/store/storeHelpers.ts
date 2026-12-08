import { DEMO_MEMBER_IDS } from "@/lib/demoSeedData";
import type { Expense, RouteStop, Trip, TripMember } from "@/types/database";
import type { TripStoreState } from "@/store/types";

export function sortMembers(members: TripMember[]): TripMember[] {
  return [...members].sort((a, b) => a.joined_at.localeCompare(b.joined_at));
}

export function sortRouteStops(stops: RouteStop[]): RouteStop[] {
  return [...stops].sort((a, b) => a.order_index - b.order_index);
}

export function sortExpenses(expenses: Expense[]): Expense[] {
  return [...expenses].sort((a, b) => {
    const byDate = b.expense_date.localeCompare(a.expense_date);
    return byDate !== 0 ? byDate : b.created_at.localeCompare(a.created_at);
  });
}

export function upsertById<T extends { id: string }>(items: T[], next: T): T[] {
  const index = items.findIndex((item) => item.id === next.id);
  if (index === -1) return [...items, next];
  const copy = [...items];
  copy[index] = next;
  return copy;
}

export function resolveDefaultViewerId(
  trip: Trip,
  members: TripMember[],
  userId: string | null
): string | null {
  if (userId) {
    const matched = members.find((m) => m.user_id === userId);
    if (matched) return matched.id;
  }
  if (trip.is_demo) {
    const aarav = members.find((m) => m.id === DEMO_MEMBER_IDS.aarav);
    if (aarav) return aarav.id;
  }
  const firstAdmin = members.find((m) => m.role === "admin");
  return firstAdmin?.id ?? members[0]?.id ?? null;
}

export function isRpcMissingError(error: {
  code?: string;
  message?: string;
}): boolean {
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();
  return (
    code === "42883" ||
    code === "PGRST202" ||
    msg.includes("could not find the function") ||
    msg.includes("does not exist")
  );
}

export function guardTripEditable(state: TripStoreState): boolean {
  if (!state.trip) return false;
  if (state.trip.status === "closed") {
    state.pushToast({
      kind: "error",
      title: "Trip is closed",
      description:
        "Reopen the trip before modifying members, route, or expenses.",
    });
    return false;
  }
  return true;
}
