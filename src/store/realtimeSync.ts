import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/helpers";
import {
  sortExpenses,
  sortMembers,
  sortRouteStops,
  upsertById,
} from "@/store/storeHelpers";
import type { StoreGet, StoreSet } from "@/store/types";
import type {
  Expense,
  ExpenseSplit,
  RouteStop,
  Trip,
  TripMember,
} from "@/types/database";

export function createRealtimeSubscription(
  tripId: string,
  set: StoreSet,
  get: StoreGet
): () => void {
  if (!isSupabaseConfigured() || get().isOfflineDemo) {
    return () => {};
  }

  const supabase = createClient();
  const channel: RealtimeChannel = supabase
    .channel(`trip-workspace:${tripId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "trips",
        filter: `id=eq.${tripId}`,
      },
      (payload) => {
        if (payload.eventType === "UPDATE" && payload.new) {
          set({ trip: payload.new as Trip });
        }
      }
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "trip_members",
        filter: `trip_id=eq.${tripId}`,
      },
      (payload) => {
        if (payload.eventType === "DELETE" && payload.old) {
          const oldId = (payload.old as { id: string }).id;
          set((state) => ({
            members: state.members.filter((m) => m.id !== oldId),
          }));
        } else if (payload.new) {
          const nextMember = payload.new as TripMember;
          set((state) => ({
            members: sortMembers(upsertById(state.members, nextMember)),
          }));
        }
      }
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "route_stops",
        filter: `trip_id=eq.${tripId}`,
      },
      (payload) => {
        if (payload.eventType === "DELETE" && payload.old) {
          const oldId = (payload.old as { id: string }).id;
          set((state) => ({
            routeStops: state.routeStops.filter((s) => s.id !== oldId),
          }));
        } else if (payload.new) {
          const nextStop = payload.new as RouteStop;
          set((state) => ({
            routeStops: sortRouteStops(upsertById(state.routeStops, nextStop)),
          }));
        }
      }
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "expenses",
        filter: `trip_id=eq.${tripId}`,
      },
      async (payload) => {
        if (payload.eventType === "DELETE" && payload.old) {
          const oldId = (payload.old as { id: string }).id;
          set((state) => ({
            expenses: state.expenses.filter((e) => e.id !== oldId),
            expenseSplits: state.expenseSplits.filter(
              (s) => s.expense_id !== oldId
            ),
          }));
        } else if (payload.new) {
          const nextExpense = payload.new as Expense;
          set((state) => ({
            expenses: sortExpenses(upsertById(state.expenses, nextExpense)),
          }));
          // Merge splits if present; never wipe Realtime-arrived splits with an empty fetch
          const { data } = await supabase
            .from("expense_splits")
            .select("*")
            .eq("expense_id", nextExpense.id);
          if (data && data.length > 0) {
            const incoming = data as ExpenseSplit[];
            set((state) => {
              let merged = state.expenseSplits;
              for (const split of incoming) {
                merged = upsertById(merged, split);
              }
              return { expenseSplits: merged };
            });
          }
        }
      }
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "expense_splits",
      },
      (payload) => {
        const tripExpenseIds = new Set(get().expenses.map((e) => e.id));
        if (payload.eventType === "DELETE" && payload.old) {
          const oldSplit = payload.old as { id: string };
          set((state) => ({
            expenseSplits: state.expenseSplits.filter(
              (s) => s.id !== oldSplit.id
            ),
          }));
        } else if (payload.new) {
          const nextSplit = payload.new as ExpenseSplit;
          if (!tripExpenseIds.has(nextSplit.expense_id)) return;
          set((state) => ({
            expenseSplits: upsertById(state.expenseSplits, nextSplit),
          }));
        }
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}
