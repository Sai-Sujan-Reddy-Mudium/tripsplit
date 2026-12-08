import {
  DEMO_EXPENSE_SPLITS,
  DEMO_EXPENSES,
  DEMO_MEMBER_IDS,
  DEMO_MEMBERS,
  DEMO_ROUTE_STOPS,
  DEMO_TRIP,
  DEMO_TRIP_ID,
} from "@/lib/demoSeedData";
import { createClient } from "@/lib/supabase/client";
import { getErrorMessage, isSupabaseConfigured } from "@/lib/supabase/helpers";
import {
  guardTripEditable,
  resolveDefaultViewerId,
  sortExpenses,
  sortMembers,
  sortRouteStops,
  upsertById,
} from "@/store/storeHelpers";
import type { StoreGet, StoreSet, TripStoreState } from "@/store/types";
import type {
  Expense,
  ExpenseSplit,
  RouteStop,
  Trip,
  TripMember,
} from "@/types/database";

type TripActions = Pick<
  TripStoreState,
  | "loadTrip"
  | "addMember"
  | "updateMemberRole"
  | "markMemberLeft"
  | "reactivateMember"
  | "updateTripStatus"
>;

export function createTripActions(set: StoreSet, get: StoreGet): TripActions {
  return {
    loadTrip: async (tripId) => {
      set({ isLoading: true, isOfflineDemo: false, error: null });

      const loadOfflineDemoFallback = (notice?: string) => {
        const members = sortMembers(DEMO_MEMBERS);
        set({
          trip: { ...DEMO_TRIP },
          members,
          routeStops: sortRouteStops(DEMO_ROUTE_STOPS),
          expenses: sortExpenses(DEMO_EXPENSES),
          expenseSplits: [...DEMO_EXPENSE_SPLITS],
          activeMemberId: DEMO_MEMBER_IDS.aarav,
          currentUserId: null,
          isLoading: false,
          isOfflineDemo: true,
          error: null,
        });
        if (notice) {
          get().pushToast({
            kind: "info",
            title: "Interactive Demo Mode",
            description: notice,
          });
        }
      };

      if (!isSupabaseConfigured()) {
        if (tripId === DEMO_TRIP_ID) {
          loadOfflineDemoFallback(
            "Running with local Rajasthan demo state (configure .env.local for live Supabase sync)."
          );
          return;
        }
        set({
          isLoading: false,
          error:
            "Supabase environment variables are not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
        });
        return;
      }

      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        const userId = user?.id ?? null;

        const { data: tripData, error: tripError } = await supabase
          .from("trips")
          .select("*")
          .eq("id", tripId)
          .maybeSingle<Trip>();

        if (tripError) throw tripError;

        if (!tripData) {
          if (tripId === DEMO_TRIP_ID) {
            loadOfflineDemoFallback(
              "Demo trip not yet seeded in Supabase; loaded local Rajasthan demo snapshot."
            );
            return;
          }
          set({
            trip: null,
            isLoading: false,
            error: "Trip not found or you do not have access to view it.",
          });
          return;
        }

        const [membersRes, stopsRes, expensesRes] = await Promise.all([
          supabase
            .from("trip_members")
            .select("*")
            .eq("trip_id", tripId)
            .order("joined_at", { ascending: true }),
          supabase
            .from("route_stops")
            .select("*")
            .eq("trip_id", tripId)
            .order("order_index", { ascending: true }),
          supabase
            .from("expenses")
            .select("*")
            .eq("trip_id", tripId)
            .order("expense_date", { ascending: false }),
        ]);

        if (membersRes.error) throw membersRes.error;
        if (stopsRes.error) throw stopsRes.error;
        if (expensesRes.error) throw expensesRes.error;

        const members = sortMembers((membersRes.data ?? []) as TripMember[]);
        const routeStops = sortRouteStops((stopsRes.data ?? []) as RouteStop[]);
        const expenses = sortExpenses((expensesRes.data ?? []) as Expense[]);
        const expenseIds = expenses.map((e) => e.id);

        let expenseSplits: ExpenseSplit[] = [];
        if (expenseIds.length > 0) {
          const splitsRes = await supabase
            .from("expense_splits")
            .select("*")
            .in("expense_id", expenseIds);
          if (splitsRes.error) throw splitsRes.error;
          expenseSplits = (splitsRes.data ?? []) as ExpenseSplit[];
        }

        set({
          trip: tripData,
          members,
          routeStops,
          expenses,
          expenseSplits,
          currentUserId: userId,
          activeMemberId: resolveDefaultViewerId(tripData, members, userId),
          isLoading: false,
          isOfflineDemo: false,
          error: null,
        });
      } catch (err) {
        if (tripId === DEMO_TRIP_ID) {
          loadOfflineDemoFallback(
            "Could not reach Supabase; running local Rajasthan demo snapshot."
          );
          return;
        }
        const message = getErrorMessage(err, "Failed to load trip workspace.");
        set({ isLoading: false, error: message });
        get().pushToast({
          kind: "error",
          title: "Could not load trip",
          description: message,
        });
      }
    },

    addMember: async ({ display_name, role = "member", joined_at }) => {
      const state = get();
      if (!guardTripEditable(state) || !state.trip) return null;

      const trimmed = display_name.trim();
      if (!trimmed) {
        get().pushToast({
          kind: "error",
          title: "Name required",
          description: "Enter a display name before adding a traveler.",
        });
        return null;
      }

      const newMember: TripMember = {
        id: crypto.randomUUID(),
        trip_id: state.trip.id,
        user_id: null,
        display_name: trimmed,
        role,
        joined_at,
        left_at: null,
        is_active: true,
      };

      if (state.isOfflineDemo) {
        set({ members: sortMembers([...state.members, newMember]) });
        get().pushToast({
          kind: "success",
          title: "Member added",
          description: `${trimmed} joined the trip.`,
        });
        return newMember;
      }

      set({ isMutating: true });
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("trip_members")
          .insert(newMember)
          .select("*")
          .single<TripMember>();

        if (error) throw error;

        set((prev) => ({
          members: sortMembers(upsertById(prev.members, data)),
          isMutating: false,
        }));
        get().pushToast({
          kind: "success",
          title: "Member added",
          description: `${data.display_name} joined the trip.`,
        });
        return data;
      } catch (err) {
        set({ isMutating: false });
        get().pushToast({
          kind: "error",
          title: "Could not add member",
          description: getErrorMessage(err, "Failed to add trip member."),
        });
        return null;
      }
    },

    updateMemberRole: async (memberId, role) => {
      const state = get();
      if (!guardTripEditable(state)) return;
      const target = state.members.find((m) => m.id === memberId);
      if (!target) return;

      if (state.isOfflineDemo) {
        set({
          members: state.members.map((m) =>
            m.id === memberId ? { ...m, role } : m
          ),
        });
        get().pushToast({
          kind: "success",
          title: "Role updated",
          description: `${target.display_name} is now ${role}.`,
        });
        return;
      }

      set({ isMutating: true });
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("trip_members")
          .update({ role })
          .eq("id", memberId)
          .select("*")
          .single<TripMember>();
        if (error) throw error;

        set((prev) => ({
          members: sortMembers(upsertById(prev.members, data)),
          isMutating: false,
        }));
        get().pushToast({
          kind: "success",
          title: "Role updated",
          description: `${data.display_name} is now ${role}.`,
        });
      } catch (err) {
        set({ isMutating: false });
        get().pushToast({
          kind: "error",
          title: "Role update failed",
          description: getErrorMessage(err, "Could not update member role."),
        });
      }
    },

    markMemberLeft: async (memberId, leftAt) => {
      const state = get();
      if (!guardTripEditable(state)) return;
      const target = state.members.find((m) => m.id === memberId);
      if (!target) return;

      if (Date.parse(leftAt) < Date.parse(target.joined_at)) {
        get().pushToast({
          kind: "error",
          title: "Invalid exit date",
          description:
            "Exit date cannot be earlier than the member's join date.",
        });
        return;
      }

      if (state.isOfflineDemo) {
        set({
          members: state.members.map((m) =>
            m.id === memberId ? { ...m, left_at: leftAt, is_active: false } : m
          ),
        });
        get().pushToast({
          kind: "info",
          title: "Early exit recorded",
          description: `${target.display_name} marked as left trip.`,
        });
        return;
      }

      set({ isMutating: true });
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("trip_members")
          .update({ left_at: leftAt, is_active: false })
          .eq("id", memberId)
          .select("*")
          .single<TripMember>();
        if (error) throw error;

        set((prev) => ({
          members: sortMembers(upsertById(prev.members, data)),
          isMutating: false,
        }));
        get().pushToast({
          kind: "info",
          title: "Early exit recorded",
          description: `${data.display_name} marked as left trip.`,
        });
      } catch (err) {
        set({ isMutating: false });
        get().pushToast({
          kind: "error",
          title: "Update failed",
          description: getErrorMessage(err, "Could not mark member as left."),
        });
      }
    },

    reactivateMember: async (memberId) => {
      const state = get();
      if (!guardTripEditable(state)) return;
      const target = state.members.find((m) => m.id === memberId);
      if (!target) return;

      if (state.isOfflineDemo) {
        set({
          members: state.members.map((m) =>
            m.id === memberId ? { ...m, left_at: null, is_active: true } : m
          ),
        });
        get().pushToast({
          kind: "success",
          title: "Member reactivated",
          description: `${target.display_name} is active again.`,
        });
        return;
      }

      set({ isMutating: true });
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("trip_members")
          .update({ left_at: null, is_active: true })
          .eq("id", memberId)
          .select("*")
          .single<TripMember>();
        if (error) throw error;

        set((prev) => ({
          members: sortMembers(upsertById(prev.members, data)),
          isMutating: false,
        }));
        get().pushToast({
          kind: "success",
          title: "Member reactivated",
          description: `${data.display_name} is active again.`,
        });
      } catch (err) {
        set({ isMutating: false });
        get().pushToast({
          kind: "error",
          title: "Update failed",
          description: getErrorMessage(err, "Could not reactivate member."),
        });
      }
    },

    updateTripStatus: async (status) => {
      const state = get();
      if (!state.trip) return;

      if (state.isOfflineDemo) {
        set({ trip: { ...state.trip, status } });
        get().pushToast({
          kind: "info",
          title: status === "closed" ? "Trip closed" : "Trip reopened",
        });
        return;
      }

      set({ isMutating: true });
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("trips")
          .update({ status })
          .eq("id", state.trip.id)
          .select("*")
          .single<Trip>();
        if (error) throw error;

        set({ trip: data, isMutating: false });
        get().pushToast({
          kind: "info",
          title: status === "closed" ? "Trip closed" : "Trip reopened",
        });
      } catch (err) {
        set({ isMutating: false });
        get().pushToast({
          kind: "error",
          title: "Could not update trip status",
          description: getErrorMessage(err, "Trip status update failed."),
        });
      }
    },
  };
}
