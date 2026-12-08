"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Calendar, MapPin, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  generateJoinCode,
  getErrorMessage,
  isSupabaseConfigured,
} from "@/lib/supabase/helpers";
import { useTripStore } from "@/store/useTripStore";

export default function NewTripPage() {
  const router = useRouter();
  const pushToast = useTripStore((s) => s.pushToast);

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [startDate, setStartDate] = useState("2026-12-10");
  const [endDate, setEndDate] = useState("2026-12-16");
  const [baseCurrency, setBaseCurrency] = useState("INR");
  const [organizerName, setOrganizerName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const configured = isSupabaseConfigured();

  useEffect(() => {
    if (!configured) {
      setCheckingAuth(false);
      return;
    }

    const supabase = createClient();
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (!data.user) {
          router.replace("/auth?next=/trips/new");
          return;
        }
        setUserId(data.user.id);
        const fallbackName = data.user.email?.split("@")[0] ?? "Trip Organizer";
        setOrganizerName((prev) => prev || fallbackName);
        setCheckingAuth(false);
      })
      .catch(() => {
        setCheckingAuth(false);
      });
  }, [configured, router]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg(null);

    if (!configured) {
      setErrorMsg(
        "Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to persist new trips, or open the Demo Trip."
      );
      return;
    }

    if (!userId) {
      router.push("/auth?next=/trips/new");
      return;
    }

    if (endDate < startDate) {
      setErrorMsg("End date cannot be earlier than start date.");
      return;
    }

    setIsSubmitting(true);
    try {
      const supabase = createClient();
      const tripId = crypto.randomUUID();
      const joinCode = generateJoinCode();
      const joinedAtIso = `${startDate}T00:00:00Z`;

      const { error: tripError } = await supabase.from("trips").insert({
        id: tripId,
        name: name.trim(),
        origin: origin.trim(),
        destination: destination.trim(),
        start_date: startDate,
        end_date: endDate,
        base_currency: baseCurrency,
        join_code: joinCode,
        status: "active",
        is_demo: false,
        created_by: userId,
      });
      if (tripError) throw tripError;

      const { error: memberError } = await supabase.from("trip_members").insert({
        trip_id: tripId,
        user_id: userId,
        display_name: organizerName.trim() || "Organizer",
        role: "admin",
        joined_at: joinedAtIso,
        left_at: null,
        is_active: true,
      });
      if (memberError) throw memberError;

      const { error: stopsError } = await supabase.from("route_stops").insert([
        {
          trip_id: tripId,
          order_index: 0,
          location_name: origin.trim(),
          travel_mode_to_next: "car",
          notes: "Trip starting point",
        },
        {
          trip_id: tripId,
          order_index: 1,
          location_name: destination.trim(),
          travel_mode_to_next: "none",
          notes: "Final destination",
        },
      ]);
      if (stopsError) throw stopsError;

      pushToast({
        kind: "success",
        title: "Trip created",
        description: `Invite code: ${joinCode}`,
      });
      router.push(`/trips/${tripId}`);
    } catch (err) {
      setErrorMsg(getErrorMessage(err, "Failed to create trip."));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <div className="h-80 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-8 sm:py-12">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Home
      </Link>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">Create a New Trip</h1>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              You join automatically as Trip Admin from the trip start date.
            </p>
          </div>
          <Link
            href="/demo"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-teal-700/10 px-3 py-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Try Demo
          </Link>
        </div>

        {!configured ? (
          <div className="mt-4 rounded-xl border border-amber-300/60 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
            Supabase is not configured in `.env.local`. Creating persistent trips
            requires Supabase credentials, or you can test all features in{" "}
            <Link href="/demo" className="font-semibold underline">
              Demo Mode
            </Link>
            .
          </div>
        ) : null}

        {errorMsg ? (
          <div className="mt-4 rounded-xl border border-rose-300/60 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200">
            {errorMsg}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Trip Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Himachal Backpack Loop"
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Origin City
              </label>
              <div className="relative mt-1">
                <MapPin className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  placeholder="Delhi"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] py-2.5 pr-3 pl-9 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Destination City
              </label>
              <div className="relative mt-1">
                <MapPin className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="Manali"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] py-2.5 pr-3 pl-9 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Start Date
              </label>
              <div className="relative mt-1">
                <Calendar className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] py-2.5 pr-3 pl-9 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                End Date
              </label>
              <div className="relative mt-1">
                <Calendar className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="date"
                  required
                  value={endDate}
                  min={startDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] py-2.5 pr-3 pl-9 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Your Display Name
              </label>
              <input
                type="text"
                required
                value={organizerName}
                onChange={(e) => setOrganizerName(e.target.value)}
                placeholder="e.g. Aarav"
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Base Currency
              </label>
              <select
                value={baseCurrency}
                onChange={(e) => setBaseCurrency(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
              >
                <option value="INR">INR (&#8377;)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (&euro;)</option>
                <option value="GBP">GBP (&pound;)</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="ts-press w-full rounded-xl bg-teal-700 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
          >
            {isSubmitting ? "Creating Trip..." : "Create Trip & Generate Invite Link"}
          </button>
        </form>
      </div>
    </div>
  );
}
