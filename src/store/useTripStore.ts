"use client";

import { create } from "zustand";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { getErrorMessage, isSupabaseConfigured } from "@/lib/supabase/helpers";
import {
  DEMO_EXPENSE_SPLITS,
  DEMO_EXPENSES,
  DEMO_MEMBER_IDS,
  DEMO_MEMBERS,
  DEMO_ROUTE_STOPS,
  DEMO_TRIP,
  DEMO_TRIP_ID,
} from "@/lib/demoSeedData";
import type {
  Expense,
  ExpenseCategory,
  ExpenseSplit,
  MemberRole,
  RouteStop,
  SplitType,
  Trip,
  TripMember,
  TripStatus,
} from "@/types/database";

export interface ToastMessage {
  id: string;
  kind: "success" | "error" | "info";
  title: string;
  description?: string;
}

export interface NewExpenseInput {
  title: string;
  amount_paise: number;
  category: ExpenseCategory;
  expense_date: string;
  is_fixed_upfront: boolean;
  paid_by_member_id: string;
  split_type: SplitType;
  splits: Array<{ member_id: string; owed_amount_paise: number }>;
}

interface TripStoreState {
  trip: Trip | null;
  members: TripMember[];
  routeStops: RouteStop[];
  expenses: Expense[];
  expenseSplits: ExpenseSplit[];
  activeMemberId: string | null;
  currentUserId: string | null;
  isLoading: boolean;
  isMutating: boolean;
  isOfflineDemo: boolean;
  error: string | null;
  toasts: ToastMessage[];

  pushToast: (toast: Omit<ToastMessage, "id">) => void;
  dismissToast: (id: string) => void;
  setActiveMemberId: (memberId: string | null) => void;
  resetStore: () => void;

  loadTrip: (tripId: string) => Promise<void>;
  subscribeToTrip: (tripId: string) => () => void;

  // FR-1: Member & Trip status actions
  addMember: (input: {
    display_name: string;
    role?: MemberRole;
    joined_at: string;
  }) => Promise<TripMember | null>;
  updateMemberRole: (memberId: string, role: MemberRole) => Promise<void>;
  markMemberLeft: (memberId: string, leftAt: string) => Promise<void>;
  reactivateMember: (memberId: string) => Promise<void>;
  updateTripStatus: (status: TripStatus) => Promise<void>;

  // FR-2: Route planner actions
  upsertRouteStops: (
    normalizedStops: RouteStop[],
    deletedStopIds?: string[]
  ) => Promise<boolean>;

  // FR-3 & FR-4: Expense actions
  addExpenseWithSplits: (input: NewExpenseInput) => Promise<Expense | null>;
  deleteExpense: (expenseId: string) => Promise<void>;
}

function sortMembers(members: TripMember[]): TripMember[] {
  return [...members].sort((a, b) => a.joined_at.localeCompare(b.joined_at));
}

function sortRouteStops(stops: RouteStop[]): RouteStop[] {
  return [...stops].sort((a, b) => a.order_index - b.order_index);
}

function sortExpenses(expenses: Expense[]): Expense[] {
  return [...expenses].sort((a, b) => {
    const byDate = b.expense_date.localeCompare(a.expense_date);
    return byDate !== 0 ? byDate : b.created_at.localeCompare(a.created_at);
  });
}

function upsertById<T extends { id: string }>(items: T[], next: T): T[] {
  const index = items.findIndex((item) => item.id === next.id);
  if (index === -1) return [...items, next];
  const copy = [...items];
  copy[index] = next;
  return copy;
}

function resolveDefaultViewerId(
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

function isRpcMissingError(error: { code?: string; message?: string }): boolean {
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();
  return (
    code === "42883" ||
    code === "PGRST202" ||
    msg.includes("could not find the function") ||
    msg.includes("does not exist")
  );
}

function guardTripEditable(state: TripStoreState): boolean {
  if (!state.trip) return false;
  if (state.trip.status === "closed") {
    state.pushToast({
      kind: "error",
      title: "Trip is closed",
      description: "Reopen the trip before modifying members, route, or expenses.",
    });
    return false;
  }
  return true;
}

export const useTripStore = create<TripStoreState>((set, get) => ({
  trip: null,
  members: [],
  routeStops: [],
  expenses: [],
  expenseSplits: [],
  activeMemberId: null,
  currentUserId: null,
  isLoading: false,
  isMutating: false,
  isOfflineDemo: false,
  error: null,
  toasts: [],

  pushToast: (toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    set((state) => ({ toasts: [...state.toasts, { ...toast, id }] }));
    if (typeof window !== "undefined") {
      window.setTimeout(() => {
        get().dismissToast(id);
      }, 4500);
    }
  },

  dismissToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((toast) => toast.id !== id),
    }));
  },

  setActiveMemberId: (memberId) => set({ activeMemberId: memberId }),

  resetStore: () =>
    set({
      trip: null,
      members: [],
      routeStops: [],
      expenses: [],
      expenseSplits: [],
      activeMemberId: null,
      isLoading: false,
      isMutating: false,
      isOfflineDemo: false,
      error: null,
    }),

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

  subscribeToTrip: (tripId) => {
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
        description: "Exit date cannot be earlier than the member's join date.",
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

  upsertRouteStops: async (normalizedStops, deletedStopIds = []) => {
    const state = get();
    if (!guardTripEditable(state) || !state.trip) return false;

    const reindexed = normalizedStops.map((stop, index) => ({
      ...stop,
      trip_id: state.trip!.id,
      order_index: index,
    }));

    if (state.isOfflineDemo) {
      set({ routeStops: reindexed });
      return true;
    }

    set({ isMutating: true });
    try {
      const supabase = createClient();

      if (deletedStopIds.length > 0) {
        const { error: deleteError } = await supabase
          .from("route_stops")
          .delete()
          .in("id", deletedStopIds);
        if (deleteError) throw deleteError;
      }

      if (reindexed.length > 0) {
        const { data, error: upsertError } = await supabase
          .from("route_stops")
          .upsert(reindexed, { onConflict: "id" })
          .select("*");
        if (upsertError) throw upsertError;

        set({
          routeStops: sortRouteStops((data ?? reindexed) as RouteStop[]),
          isMutating: false,
        });
      } else {
        set({ routeStops: [], isMutating: false });
      }
      return true;
    } catch (err) {
      set({ isMutating: false });
      get().pushToast({
        kind: "error",
        title: "Route update failed",
        description: getErrorMessage(err, "Could not sync route stops."),
      });
      return false;
    }
  },

  addExpenseWithSplits: async (input) => {
    const state = get();
    if (!guardTripEditable(state) || !state.trip) return null;

    const expenseId = crypto.randomUUID();
    const nowIso = new Date().toISOString();

    const newExpense: Expense = {
      id: expenseId,
      trip_id: state.trip.id,
      title: input.title.trim(),
      amount_paise: input.amount_paise,
      category: input.category,
      expense_date: input.expense_date,
      is_fixed_upfront: input.is_fixed_upfront,
      paid_by_member_id: input.paid_by_member_id,
      split_type: input.split_type,
      created_by: state.currentUserId,
      created_at: nowIso,
    };

    const newSplits: ExpenseSplit[] = input.splits.map((s) => ({
      id: crypto.randomUUID(),
      expense_id: expenseId,
      member_id: s.member_id,
      owed_amount_paise: s.owed_amount_paise,
    }));

    if (state.isOfflineDemo) {
      set((prev) => ({
        expenses: sortExpenses([newExpense, ...prev.expenses]),
        expenseSplits: [...prev.expenseSplits, ...newSplits],
      }));
      get().pushToast({
        kind: "success",
        title: "Expense added",
        description: `${newExpense.title} logged to the ledger.`,
      });
      return newExpense;
    }

    set({ isMutating: true });
    try {
      const supabase = createClient();
      let insertedExpense: Expense | null = null;
      let persistedSplits: ExpenseSplit[] = newSplits;

      const { data: rpcExpense, error: rpcError } = await supabase.rpc(
        "create_expense_with_splits",
        {
          p_id: expenseId,
          p_trip_id: state.trip.id,
          p_title: newExpense.title,
          p_amount_paise: newExpense.amount_paise,
          p_category: newExpense.category,
          p_expense_date: newExpense.expense_date,
          p_is_fixed_upfront: newExpense.is_fixed_upfront,
          p_paid_by_member_id: newExpense.paid_by_member_id,
          p_split_type: newExpense.split_type,
          p_splits: newSplits.map((s) => ({
            id: s.id,
            member_id: s.member_id,
            owed_amount_paise: s.owed_amount_paise,
          })),
        }
      );

      if (!rpcError && rpcExpense) {
        insertedExpense = rpcExpense as Expense;
      } else if (rpcError && !isRpcMissingError(rpcError)) {
        throw rpcError;
      } else {
        // Fallback when migration 002 RPC is not yet deployed on remote DB
        const { data: fallbackExpense, error: expenseError } = await supabase
          .from("expenses")
          .insert(newExpense)
          .select("*")
          .single<Expense>();
        if (expenseError) throw expenseError;

        const { data: insertedSplits, error: splitsError } = await supabase
          .from("expense_splits")
          .insert(newSplits)
          .select("*");
        if (splitsError) {
          await supabase.from("expenses").delete().eq("id", expenseId);
          throw splitsError;
        }
        insertedExpense = fallbackExpense;
        if (insertedSplits) {
          persistedSplits = insertedSplits as ExpenseSplit[];
        }
      }

      if (!insertedExpense) {
        throw new Error("Expense creation returned empty result.");
      }

      set((prev) => ({
        expenses: sortExpenses(upsertById(prev.expenses, insertedExpense!)),
        expenseSplits: [
          ...prev.expenseSplits.filter((s) => s.expense_id !== expenseId),
          ...persistedSplits,
        ],
        isMutating: false,
      }));
      get().pushToast({
        kind: "success",
        title: "Expense added",
        description: `${insertedExpense.title} logged to the ledger.`,
      });
      return insertedExpense;
    } catch (err) {
      set({ isMutating: false });
      get().pushToast({
        kind: "error",
        title: "Could not save expense",
        description: getErrorMessage(err, "Expense submission failed."),
      });
      return null;
    }
  },

  deleteExpense: async (expenseId) => {
    const state = get();
    if (!guardTripEditable(state)) return;
    const target = state.expenses.find((e) => e.id === expenseId);
    if (!target) return;

    if (state.isOfflineDemo) {
      set((prev) => ({
        expenses: prev.expenses.filter((e) => e.id !== expenseId),
        expenseSplits: prev.expenseSplits.filter(
          (s) => s.expense_id !== expenseId
        ),
      }));
      get().pushToast({
        kind: "info",
        title: "Expense deleted",
        description: target.title,
      });
      return;
    }

    set({ isMutating: true });
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("expenses")
        .delete()
        .eq("id", expenseId);
      if (error) throw error;

      set((prev) => ({
        expenses: prev.expenses.filter((e) => e.id !== expenseId),
        expenseSplits: prev.expenseSplits.filter(
          (s) => s.expense_id !== expenseId
        ),
        isMutating: false,
      }));
      get().pushToast({
        kind: "info",
        title: "Expense deleted",
        description: target.title,
      });
    } catch (err) {
      set({ isMutating: false });
      get().pushToast({
        kind: "error",
        title: "Delete failed",
        description: getErrorMessage(err, "Could not delete expense."),
      });
    }
  },
}));
