"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Check,
  Copy,
  LogOut,
  RotateCcw,
  Shield,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import {
  formatShortDateTime,
  getDefaultTripDatetimeLocal,
} from "@/lib/dateUtils";
import { useTripStore } from "@/store/useTripStore";
import type { MemberRole, TripMember } from "@/types/database";

export function MembersAttendancePanel({
  isAdmin,
  isTripClosed,
}: {
  isAdmin: boolean;
  isTripClosed: boolean;
}) {
  const trip = useTripStore((s) => s.trip);
  const members = useTripStore((s) => s.members);
  const activeMemberId = useTripStore((s) => s.activeMemberId);
  const addMember = useTripStore((s) => s.addMember);
  const updateMemberRole = useTripStore((s) => s.updateMemberRole);
  const markMemberLeft = useTripStore((s) => s.markMemberLeft);
  const reactivateMember = useTripStore((s) => s.reactivateMember);
  const pushToast = useTripStore((s) => s.pushToast);

  const [copiedInvite, setCopiedInvite] = useState(false);
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState<MemberRole>("member");
  const [newJoinedAt, setNewJoinedAt] = useState(() =>
    trip
      ? getDefaultTripDatetimeLocal(trip.start_date, trip.end_date, {
          defaultTime: "09:00",
        })
      : ""
  );

  const [exitTargetId, setExitTargetId] = useState<string | null>(null);
  const [exitLeftAt, setExitLeftAt] = useState("");

  useEffect(() => {
    if (!trip) return;
    setNewJoinedAt(
      getDefaultTripDatetimeLocal(trip.start_date, trip.end_date, {
        defaultTime: "09:00",
      })
    );
  }, [trip]);

  if (!trip) return null;

  const invitePath = `/join/${trip.join_code}`;

  const handleCopyInvite = async () => {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}${invitePath}`
        : invitePath;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
      pushToast({
        kind: "success",
        title: "Invite link copied",
        description: `Code: ${trip.join_code}`,
      });
      window.setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      pushToast({
        kind: "info",
        title: "Share invite code",
        description: url,
      });
    }
  };

  const handleAddMember = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isAdmin || isTripClosed) return;
    const joinedIso = new Date(newJoinedAt).toISOString();
    const created = await addMember({
      display_name: newName,
      role: newRole,
      joined_at: joinedIso,
    });
    if (created) {
      setNewName("");
    }
  };

  const handleConfirmExit = async (member: TripMember) => {
    const leftIso = new Date(exitLeftAt).toISOString();
    await markMemberLeft(member.id, leftIso);
    setExitTargetId(null);
  };

  return (
    <div className="space-y-6">
      {/* Shareable Invite Card */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold">Shareable Web Invite</h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              Friends joining mid-trip via this link receive{" "}
              <code className="rounded bg-[var(--surface-muted)] px-1 py-0.5 text-[11px]">
                joined_at
              </code>{" "}
              stamped automatically so earlier bills exclude them by default.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 font-mono text-xs font-semibold tracking-wider">
              {trip.join_code}
            </span>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="ts-press inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800"
            >
              {copiedInvite ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Invite URL
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Admin Add / Simulate Late Joiner */}
      {isAdmin && !isTripClosed ? (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <UserPlus className="h-4 w-4 text-teal-700 dark:text-teal-300" />
            Add or Simulate Traveler Attendance
          </h3>
          <form
            onSubmit={handleAddMember}
            className="mt-3 grid gap-3 sm:grid-cols-12 sm:items-end"
          >
            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Display Name
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Meera (Day 5 Joiner)"
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Joined At
              </label>
              <input
                type="datetime-local"
                required
                value={newJoinedAt}
                onChange={(e) => setNewJoinedAt(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Role
              </label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as MemberRole)}
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="ts-press w-full rounded-xl bg-teal-700 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
              >
                Add
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {/* Member List */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Users className="h-4 w-4 text-teal-700 dark:text-teal-300" />
            Trip Roster &amp; Attendance Windows ({members.length})
          </h3>
          {!isAdmin ? (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Admin role required to edit attendance
            </span>
          ) : null}
        </div>

        {members.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No travelers have joined this trip yet. Share the invite code{" "}
            <span className="font-mono font-semibold">{trip.join_code}</span>.
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {members.map((member) => {
              const isViewer = member.id === activeMemberId;
              const isEditingExit = exitTargetId === member.id;

              return (
                <li key={member.id} className="py-4 first:pt-3 last:pb-1">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-sm">
                          {member.display_name}
                        </span>
                        {isViewer ? (
                          <span className="rounded-full bg-teal-700/10 px-2 py-0.5 text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                            You
                          </span>
                        ) : null}
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            member.role === "admin"
                              ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300"
                              : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          {member.role === "admin" ? (
                            <Shield className="h-3 w-3" />
                          ) : (
                            <UserCheck className="h-3 w-3" />
                          )}
                          {member.role === "admin" ? "Admin" : "Member"}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            member.is_active && member.left_at === null
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                              : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                          }`}
                        >
                          {member.left_at ? "Left Early" : "Active"}
                        </span>
                      </div>

                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Joined: {formatShortDateTime(member.joined_at)}
                        {member.left_at
                          ? ` • Left: ${formatShortDateTime(member.left_at)}`
                          : " • Staying through end"}
                      </p>
                    </div>

                    {isAdmin && !isTripClosed ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void updateMemberRole(
                              member.id,
                              member.role === "admin" ? "member" : "admin"
                            )
                          }
                          className="ts-press rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--surface-muted)]"
                        >
                          {member.role === "admin"
                            ? "Make Member"
                            : "Make Admin"}
                        </button>

                        {member.left_at === null ? (
                          <button
                            type="button"
                            onClick={() => {
                              setExitTargetId(
                                isEditingExit ? null : member.id
                              );
                              setExitLeftAt(
                                getDefaultTripDatetimeLocal(
                                  trip.start_date,
                                  trip.end_date,
                                  {
                                    defaultTime: "18:00",
                                    minIso: member.joined_at,
                                  }
                                )
                              );
                            }}
                            className="ts-press inline-flex items-center gap-1 rounded-lg border border-amber-300/70 px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-50 dark:border-amber-700/60 dark:text-amber-300 dark:hover:bg-amber-950/40"
                          >
                            <LogOut className="h-3.5 w-3.5" />
                            Mark Left Trip
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void reactivateMember(member.id)}
                            className="ts-press inline-flex items-center gap-1 rounded-lg border border-emerald-300/70 px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-50 dark:border-emerald-700/60 dark:text-emerald-300 dark:hover:bg-emerald-950/40"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Reactivate
                          </button>
                        )}
                      </div>
                    ) : null}
                  </div>

                  {isEditingExit ? (
                    <div className="mt-3 flex flex-col gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 sm:flex-row sm:items-end">
                      <div className="flex-1">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                          Exit Timestamp (left_at)
                        </label>
                        <input
                          type="datetime-local"
                          value={exitLeftAt}
                          onChange={(e) => setExitLeftAt(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => void handleConfirmExit(member)}
                          className="ts-press rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                        >
                          Save Exit
                        </button>
                        <button
                          type="button"
                          onClick={() => setExitTargetId(null)}
                          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
