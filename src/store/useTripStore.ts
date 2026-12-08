"use client";

import { create } from "zustand";
import { createExpenseActions } from "@/store/expenseActions";
import { createRealtimeSubscription } from "@/store/realtimeSync";
import { createRouteActions } from "@/store/routeActions";
import { createTripActions } from "@/store/tripActions";
import type { NewExpenseInput, ToastMessage, TripStoreState } from "@/store/types";

export type { NewExpenseInput, ToastMessage };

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

  subscribeToTrip: (tripId) => createRealtimeSubscription(tripId, set, get),

  ...createTripActions(set, get),
  ...createRouteActions(set, get),
  ...createExpenseActions(set, get),
}));
