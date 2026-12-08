import { createClient } from "@supabase/supabase-js";
import {
  DEMO_EXPENSE_SPLITS,
  DEMO_EXPENSES,
  DEMO_MEMBERS,
  DEMO_ROUTE_STOPS,
  DEMO_TRIP,
  DEMO_TRIP_ID,
} from "../src/lib/demoSeedData";

/**
 * Idempotent seed helper that resets and populates the public Rajasthan Demo Trip
 * in Supabase using either the service role key (preferred) or anon key (allowed
 * for demo trips via RLS policies).
 */
export async function seedDemoTrip(): Promise<void> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY / NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error: tripError } = await supabase
    .from("trips")
    .upsert(DEMO_TRIP, { onConflict: "id" });
  if (tripError) {
    throw new Error(`Failed to upsert demo trip: ${tripError.message}`);
  }

  const { error: clearExpensesError } = await supabase
    .from("expenses")
    .delete()
    .eq("trip_id", DEMO_TRIP_ID);
  if (clearExpensesError) {
    throw new Error(`Failed to clear demo expenses: ${clearExpensesError.message}`);
  }

  const { error: clearStopsError } = await supabase
    .from("route_stops")
    .delete()
    .eq("trip_id", DEMO_TRIP_ID);
  if (clearStopsError) {
    throw new Error(`Failed to clear demo route stops: ${clearStopsError.message}`);
  }

  const { error: clearMembersError } = await supabase
    .from("trip_members")
    .delete()
    .eq("trip_id", DEMO_TRIP_ID);
  if (clearMembersError) {
    throw new Error(`Failed to clear demo members: ${clearMembersError.message}`);
  }

  const { error: membersError } = await supabase
    .from("trip_members")
    .insert(DEMO_MEMBERS);
  if (membersError) {
    throw new Error(`Failed to insert demo members: ${membersError.message}`);
  }

  const { error: stopsError } = await supabase
    .from("route_stops")
    .insert(DEMO_ROUTE_STOPS);
  if (stopsError) {
    throw new Error(`Failed to insert demo route stops: ${stopsError.message}`);
  }

  const { error: expensesError } = await supabase
    .from("expenses")
    .insert(DEMO_EXPENSES);
  if (expensesError) {
    throw new Error(`Failed to insert demo expenses: ${expensesError.message}`);
  }

  const { error: splitsError } = await supabase
    .from("expense_splits")
    .insert(DEMO_EXPENSE_SPLITS);
  if (splitsError) {
    throw new Error(`Failed to insert demo expense splits: ${splitsError.message}`);
  }
}

const isDirectExecution =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1]?.endsWith("seed-demo.ts");

if (isDirectExecution) {
  seedDemoTrip()
    .then(() => {
      console.log("Seeded Rajasthan Demo Trip successfully.");
    })
    .catch((err: unknown) => {
      console.error(err);
      process.exit(1);
    });
}
