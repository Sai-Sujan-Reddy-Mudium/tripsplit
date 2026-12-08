import { createClient } from "@/lib/supabase/client";
import { getErrorMessage } from "@/lib/supabase/helpers";
import { guardTripEditable, sortRouteStops } from "@/store/storeHelpers";
import type { StoreGet, StoreSet, TripStoreState } from "@/store/types";
import type { RouteStop } from "@/types/database";

type RouteActions = Pick<TripStoreState, "upsertRouteStops">;

export function createRouteActions(set: StoreSet, get: StoreGet): RouteActions {
  return {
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
  };
}
