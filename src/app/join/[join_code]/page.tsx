"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CalendarClock, UserPlus } from "lucide-react";
import { DEMO_JOIN_CODE, DEMO_TRIP, DEMO_TRIP_ID } from "@/lib/demoSeedData";
import { createClient } from "@/lib/supabase/client";
import { getErrorMessage, isSupabaseConfigured } from "@/lib/supabase/helpers";
import { useTripStore } from "@/store/useTripStore";
import type { Trip, TripMember } from "@/types/database";

function toLocalDatetimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function JoinTripPage() {
  const params = useParams<{ join_code: string }>();
  const router = useRouter();
  const pushToast = useTripStore((s) => s.pushToast);

  const rawCode = decodeURIComponent(params.join_code ?? "").trim().toUpperCase();
  const configured = isSupabaseConfigured();

  const [tripPreview, setTripPreview] = useState<Trip | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [displayName, setDisplayName] = useState("");
  const [joinedAtLocal, setJoinedAtLocal] = useState(() =>
    toLocalDatetimeInput(new Date())
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [requiresAuth, setRequiresAuth] = useState(false);

  useEffect(() => {
    let active = true;

    async function resolveInvite() {
      if (!configured) {
        if (rawCode === DEMO_JOIN_CODE) {
          setTripPreview(DEMO_TRIP);
        } else {
          setErrorMsg(
            `No offline trip matches code "${rawCode}". Try Demo code ${DEMO_JOIN_CODE}.`
          );
        }
        setIsLoading(false);
        return;
      }

      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        let tripData: Trip | null = null;
        const { data: rpcRows, error: rpcError } = await supabase.rpc(
          "get_trip_preview_by_join_code",
          { p_join_code: rawCode }
        );

        if (!rpcError && Array.isArray(rpcRows)) {
          tripData = (rpcRows[0] as Trip | undefined) ?? null;
        } else {
          // Fallback if migration 002 RPC has not been applied on remote DB yet
          const { data: tableTrip, error } = await supabase
            .from("trips")
            .select("*")
            .ilike("join_code", rawCode)
            .maybeSingle<Trip>();
          if (error) throw error;
          tripData = tableTrip;
        }

        if (!active) return;

        if (!tripData) {
          if (rawCode === DEMO_JOIN_CODE) {
            setTripPreview(DEMO_TRIP);
          } else {
            setRequiresAuth(!user);
            setErrorMsg(
              user
                ? `No trip found for join code "${rawCode}".`
                : `Sign in to join private trips with code "${rawCode}".`
            );
          }
          setIsLoading(false);
          return;
        }

        setTripPreview(tripData);
        if (!tripData.is_demo && !user) {
          setRequiresAuth(true);
        }
        if (user?.email) {
          setDisplayName((prev) => prev || user.email!.split("@")[0]);
        }
      } catch (err) {
        if (!active) return;
        setErrorMsg(getErrorMessage(err, "Unable to inspect invite code."));
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void resolveInvite();
    return () => {
      active = false;
    };
  }, [configured, rawCode]);

  const handleJoin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!tripPreview) return;

    const trimmedName = displayName.trim();
    if (!trimmedName) {
      setErrorMsg("Enter your display name to join this trip.");
      return;
    }

    const joinedAtIso = new Date(joinedAtLocal).toISOString();

    if (!configured && rawCode === DEMO_JOIN_CODE) {
      await useTripStore.getState().loadTrip(DEMO_TRIP_ID);
      const added = await useTripStore.getState().addMember({
        display_name: trimmedName,
        role: "member",
        joined_at: joinedAtIso,
      });
      if (added) {
        useTripStore.getState().setActiveMemberId(added.id);
      }
      router.push("/demo");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("join_trip_by_code", {
        p_join_code: rawCode,
        p_display_name: trimmedName,
        p_joined_at: joinedAtIso,
      });

      if (error) throw error;

      const joinedMember = data as TripMember;
      pushToast({
        kind: "success",
        title: `Joined ${tripPreview.name}`,
        description: `Attendance window starts ${new Date(
          joinedMember.joined_at
        ).toLocaleDateString()}.`,
      });
      router.push(`/trips/${tripPreview.id}`);
    } catch (err) {
      setErrorMsg(getErrorMessage(err, "Could not join trip."));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-md px-4 py-12">
        <div className="h-72 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-8 sm:py-12">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Home
      </Link>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-teal-700/10 px-3 py-1 text-xs font-semibold text-teal-800 dark:text-teal-300">
            Invite Code: {rawCode || "—"}
          </span>
          {tripPreview?.is_demo ? (
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              Public Demo
            </span>
          ) : null}
        </div>

        {tripPreview ? (
          <div className="mt-4">
            <h1 className="text-xl font-bold">{tripPreview.name}</h1>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              {tripPreview.origin} &rarr; {tripPreview.destination} ({tripPreview.start_date} to{" "}
              {tripPreview.end_date})
            </p>
          </div>
        ) : (
          <h1 className="mt-4 text-xl font-bold">Join Trip</h1>
        )}

        {errorMsg ? (
          <div className="mt-4 rounded-xl border border-rose-300/60 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200">
            {errorMsg}
          </div>
        ) : null}

        {requiresAuth ? (
          <div className="mt-5 space-y-3">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Sign in first so your membership and expenses stay linked to your
              account.
            </p>
            <Link
              href={`/auth?next=${encodeURIComponent(`/join/${rawCode}`)}`}
              className="ts-press inline-flex w-full items-center justify-center rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Sign In to Join Trip
            </Link>
          </div>
        ) : tripPreview ? (
          <form onSubmit={handleJoin} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Your Display Name
              </label>
              <div className="relative mt-1">
                <UserPlus className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Vikram"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] py-2.5 pr-3 pl-9 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Joining Date &amp; Time (Attendance Start)
              </label>
              <div className="relative mt-1">
                <CalendarClock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="datetime-local"
                  required
                  value={joinedAtLocal}
                  onChange={(e) => setJoinedAtLocal(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] py-2.5 pr-3 pl-9 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Expenses dated before your join timestamp are excluded from your
                split by default.
              </p>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="ts-press w-full rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
            >
              {isSubmitting ? "Joining..." : "Join Trip as Member"}
            </button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
