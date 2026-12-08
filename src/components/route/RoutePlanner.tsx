"use client";

import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bike,
  Bus,
  Car,
  Clock,
  Edit3,
  Footprints,
  MapPin,
  Plane,
  Plus,
  Train,
  Trash2,
} from "lucide-react";
import {
  insertRouteStopAfter,
  moveRouteStop,
  normalizeRouteStops,
  removeRouteStop,
} from "@/lib/routeUtils";
import { useTripStore } from "@/store/useTripStore";
import type { RouteStop, TravelMode } from "@/types/database";

const TRAVEL_MODES: Array<{
  value: TravelMode;
  label: string;
  icon: typeof Car;
}> = [
  { value: "car", label: "Car / Cab", icon: Car },
  { value: "train", label: "Train", icon: Train },
  { value: "bus", label: "Bus", icon: Bus },
  { value: "flight", label: "Flight", icon: Plane },
  { value: "bike", label: "Bike", icon: Bike },
  { value: "walking", label: "Walk", icon: Footprints },
];

function formatDuration(mins: number | null): string | null {
  if (mins === null || mins <= 0) return null;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hours === 0) return `${rem}m`;
  if (rem === 0) return `${hours}h`;
  return `${hours}h ${rem}m`;
}

function formatStopWindow(stop: RouteStop): string | null {
  const fmt = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };
  if (stop.arrival_time && stop.departure_time) {
    return `${fmt(stop.arrival_time)} → ${fmt(stop.departure_time)}`;
  }
  if (stop.departure_time) return `Depart ${fmt(stop.departure_time)}`;
  if (stop.arrival_time) return `Arrive ${fmt(stop.arrival_time)}`;
  return null;
}

function toDatetimeLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function RoutePlanner({ isTripClosed }: { isTripClosed: boolean }) {
  const trip = useTripStore((s) => s.trip);
  const routeStops = useTripStore((s) => s.routeStops);
  const upsertRouteStops = useTripStore((s) => s.upsertRouteStops);
  const pushToast = useTripStore((s) => s.pushToast);

  // `insertAfterIndex`: null = closed, -1 = prepend, i = insert after stop i
  const [insertAfterIndex, setInsertAfterIndex] = useState<number | null>(null);
  const [newLocation, setNewLocation] = useState("");
  const [newDuration, setNewDuration] = useState("120");
  const [newMode, setNewMode] = useState<TravelMode>("car");
  const [newNotes, setNewNotes] = useState("");

  const [editingStopId, setEditingStopId] = useState<string | null>(null);
  const [editLocation, setEditLocation] = useState("");
  const [editArrival, setEditArrival] = useState("");
  const [editDeparture, setEditDeparture] = useState("");
  const [editDuration, setEditDuration] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const stopRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const prevTopsRef = useRef<Map<string, number>>(new Map());
  const prevIdsRef = useRef<Set<string>>(new Set());

  // Interruptible WAAPI FLIP animation on route stop insertion & reordering
  useLayoutEffect(() => {
    const nextTops = new Map<string, number>();
    const nextIds = new Set<string>();
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    for (const stop of routeStops) {
      nextIds.add(stop.id);
      const el = stopRefs.current.get(stop.id);
      if (!el) continue;

      const currentTop = el.getBoundingClientRect().top;
      nextTops.set(stop.id, currentTop);

      const prevTop = prevTopsRef.current.get(stop.id);
      const isNewStop =
        prevIdsRef.current.size > 0 && !prevIdsRef.current.has(stop.id);

      if (prevTop !== undefined) {
        const deltaY = prevTop - currentTop;
        if (Math.abs(deltaY) > 0.5 && !prefersReducedMotion) {
          el.getAnimations().forEach((anim) => anim.cancel());
          el.animate(
            [
              { transform: `translateY(${deltaY}px)` },
              { transform: "translateY(0)" },
            ],
            {
              duration: 240,
              easing: "cubic-bezier(0.23, 1, 0.32, 1)",
            }
          );
        }
      } else if (isNewStop) {
        el.getAnimations().forEach((anim) => anim.cancel());
        el.animate(
          prefersReducedMotion
            ? [{ opacity: 0 }, { opacity: 1 }]
            : [
                { opacity: 0, transform: "scale(0.95) translateY(-6px)" },
                { opacity: 1, transform: "scale(1) translateY(0)" },
              ],
          {
            duration: prefersReducedMotion ? 150 : 220,
            easing: "cubic-bezier(0.23, 1, 0.32, 1)",
          }
        );
      }
    }

    prevTopsRef.current = nextTops;
    prevIdsRef.current = nextIds;
  }, [routeStops]);

  if (!trip) return null;

  const openInsertForm = (afterIndex: number) => {
    setInsertAfterIndex(afterIndex);
    setNewLocation("");
    setNewDuration("120");
    setNewMode("car");
    setNewNotes("");
  };

  const handleInsertSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (insertAfterIndex === null || !newLocation.trim() || isTripClosed) return;

    const mins = Number.parseInt(newDuration, 10);
    const updated = insertRouteStopAfter(routeStops, insertAfterIndex, {
      trip_id: trip.id,
      location_name: newLocation.trim(),
      stay_duration_mins: Number.isFinite(mins) && mins >= 0 ? mins : null,
      travel_mode_to_next: newMode,
      notes: newNotes.trim() || null,
    });

    const ok = await upsertRouteStops(updated);
    if (ok) {
      setInsertAfterIndex(null);
      pushToast({
        kind: "success",
        title: "Stop added",
        description: `${newLocation.trim()} inserted into route.`,
      });
    }
  };

  const handleMove = async (fromIndex: number, toIndex: number) => {
    if (isTripClosed) return;
    const reordered = moveRouteStop(routeStops, fromIndex, toIndex);
    await upsertRouteStops(reordered);
  };

  const handleDelete = async (stop: RouteStop) => {
    if (isTripClosed) return;
    const remaining = removeRouteStop(routeStops, stop.id);
    const ok = await upsertRouteStops(remaining, [stop.id]);
    if (ok) {
      pushToast({
        kind: "info",
        title: "Stop removed",
        description: `${stop.location_name} removed and indices re-synced.`,
      });
    }
  };

  const handleModeChange = async (stopIndex: number, mode: TravelMode) => {
    if (isTripClosed) return;
    const updated = normalizeRouteStops(
      routeStops.map((stop, idx) =>
        idx === stopIndex ? { ...stop, travel_mode_to_next: mode } : stop
      )
    );
    await upsertRouteStops(updated);
  };

  const startEditing = (stop: RouteStop) => {
    setEditingStopId(stop.id);
    setEditLocation(stop.location_name);
    setEditArrival(toDatetimeLocal(stop.arrival_time));
    setEditDeparture(toDatetimeLocal(stop.departure_time));
    setEditDuration(
      stop.stay_duration_mins !== null ? String(stop.stay_duration_mins) : ""
    );
    setEditNotes(stop.notes ?? "");
  };

  const handleSaveEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingStopId || !editLocation.trim() || isTripClosed) return;

    const parsedMins = Number.parseInt(editDuration, 10);
    const updated = normalizeRouteStops(
      routeStops.map((stop) =>
        stop.id === editingStopId
          ? {
              ...stop,
              location_name: editLocation.trim(),
              arrival_time: editArrival
                ? new Date(editArrival).toISOString()
                : null,
              departure_time: editDeparture
                ? new Date(editDeparture).toISOString()
                : null,
              stay_duration_mins:
                Number.isFinite(parsedMins) && parsedMins >= 0
                  ? parsedMins
                  : null,
              notes: editNotes.trim() || null,
            }
          : stop
      )
    );

    const ok = await upsertRouteStops(updated);
    if (ok) {
      setEditingStopId(null);
      pushToast({
        kind: "success",
        title: "Stop updated",
      });
    }
  };

  const renderInsertForm = () => (
    <form
      onSubmit={handleInsertSubmit}
      className="ts-panel-reveal my-3 rounded-2xl border border-teal-600/40 bg-teal-50/50 p-4 dark:border-teal-500/40 dark:bg-teal-950/20"
    >
      <div className="flex items-center justify-between pb-2">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-teal-800 dark:text-teal-300">
          Insert Route Stop
        </h4>
        <button
          type="button"
          onClick={() => setInsertAfterIndex(null)}
          className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
        >
          Cancel
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-12">
        <div className="sm:col-span-5">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
            Location Name
          </label>
          <input
            type="text"
            required
            value={newLocation}
            onChange={(e) => setNewLocation(e.target.value)}
            placeholder="e.g. Jodhpur"
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
            Stay (mins)
          </label>
          <input
            type="number"
            min={0}
            value={newDuration}
            onChange={(e) => setNewDuration(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>
        <div className="sm:col-span-4">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
            Transit to Next Stop
          </label>
          <select
            value={newMode}
            onChange={(e) => setNewMode(e.target.value as TravelMode)}
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
          >
            {TRAVEL_MODES.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-9">
          <input
            type="text"
            value={newNotes}
            onChange={(e) => setNewNotes(e.target.value)}
            placeholder="Optional notes (stay, landmarks, train number...)"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>
        <div className="sm:col-span-3">
          <button
            type="submit"
            className="ts-press w-full rounded-xl bg-teal-700 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Insert Stop
          </button>
        </div>
      </div>
    </form>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold">
            Multi-Stop Route &amp; Transit Timeline
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
            Insert stops between any two legs, switch transit modes, or reorder
            stops. Sequence indices sync automatically across all members.
          </p>
        </div>
        {!isTripClosed ? (
          <button
            type="button"
            onClick={() => openInsertForm(routeStops.length - 1)}
            className="ts-press inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Stop
          </button>
        ) : null}
      </div>

      {routeStops.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-10 text-center">
          <MapPin className="mx-auto h-8 w-8 text-slate-400" />
          <h3 className="mt-3 text-sm font-semibold">No route stops yet</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Start building your itinerary from {trip.origin} to{" "}
            {trip.destination}.
          </p>
          {!isTripClosed ? (
            <button
              type="button"
              onClick={() => openInsertForm(-1)}
              className="ts-press mt-4 inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Add First Stop
            </button>
          ) : null}
          {insertAfterIndex === -1 ? renderInsertForm() : null}
        </div>
      ) : (
        <div className="space-y-0">
          {routeStops.map((stop, index) => {
            const isFirst = index === 0;
            const isLast = index === routeStops.length - 1;
            const durationLabel = formatDuration(stop.stay_duration_mins);
            const windowLabel = formatStopWindow(stop);
            const isEditing = editingStopId === stop.id;

            return (
              <div
                key={stop.id}
                ref={(node) => {
                  if (node) {
                    stopRefs.current.set(stop.id, node);
                  } else {
                    stopRefs.current.delete(stop.id);
                  }
                }}
              >
                {/* Stop Card */}
                <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white">
                        {index + 1}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold sm:text-base">
                            {stop.location_name}
                          </h3>
                          {isFirst ? (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                              Origin
                            </span>
                          ) : null}
                          {isLast && routeStops.length > 1 ? (
                            <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-medium text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                              Destination
                            </span>
                          ) : null}
                          {durationLabel ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                              <Clock className="h-3 w-3" />
                              {durationLabel}
                            </span>
                          ) : null}
                        </div>

                        {windowLabel ? (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {windowLabel}
                          </p>
                        ) : null}

                        {stop.notes ? (
                          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                            {stop.notes}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {!isTripClosed ? (
                      <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-start">
                        <button
                          type="button"
                          disabled={isFirst}
                          onClick={() => void handleMove(index, index - 1)}
                          aria-label={`Move ${stop.location_name} up`}
                          className="rounded-lg border border-[var(--border)] p-1.5 text-slate-600 hover:bg-[var(--surface-muted)] disabled:opacity-35 dark:text-slate-300"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isLast}
                          onClick={() => void handleMove(index, index + 1)}
                          aria-label={`Move ${stop.location_name} down`}
                          className="rounded-lg border border-[var(--border)] p-1.5 text-slate-600 hover:bg-[var(--surface-muted)] disabled:opacity-35 dark:text-slate-300"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            isEditing
                              ? setEditingStopId(null)
                              : startEditing(stop)
                          }
                          aria-label={`Edit ${stop.location_name}`}
                          className="rounded-lg border border-[var(--border)] p-1.5 text-slate-600 hover:bg-[var(--surface-muted)] dark:text-slate-300"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(stop)}
                          aria-label={`Delete ${stop.location_name}`}
                          className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : null}
                  </div>

                  {isEditing ? (
                    <form
                      onSubmit={handleSaveEdit}
                      className="ts-panel-reveal mt-4 grid gap-3 border-t border-[var(--border)] pt-4 sm:grid-cols-12"
                    >
                      <div className="sm:col-span-4">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                          Location
                        </label>
                        <input
                          type="text"
                          required
                          value={editLocation}
                          onChange={(e) => setEditLocation(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-sm focus:border-teal-600 focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                          Arrival
                        </label>
                        <input
                          type="datetime-local"
                          value={editArrival}
                          onChange={(e) => setEditArrival(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                          Departure
                        </label>
                        <input
                          type="datetime-local"
                          value={editDeparture}
                          onChange={(e) => setEditDeparture(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                          Stay (mins)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={editDuration}
                          onChange={(e) => setEditDuration(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5 py-1.5 text-sm focus:border-teal-600 focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-9">
                        <input
                          type="text"
                          value={editNotes}
                          onChange={(e) => setEditNotes(e.target.value)}
                          placeholder="Stop notes"
                          className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-sm focus:border-teal-600 focus:outline-none"
                        />
                      </div>
                      <div className="flex gap-2 sm:col-span-3">
                        <button
                          type="submit"
                          className="ts-press flex-1 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingStopId(null)}
                          className="rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-medium"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : null}
                </article>

                {/* Transit Leg Connector between Stop i and Stop i + 1 */}
                {!isLast ? (
                  <div className="relative ml-7 border-l-2 border-dashed border-teal-600/35 py-3 pl-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {TRAVEL_MODES.map((mode) => {
                          const Icon = mode.icon;
                          const isSelected =
                            stop.travel_mode_to_next === mode.value;
                          return (
                            <button
                              key={mode.value}
                              type="button"
                              disabled={isTripClosed}
                              onClick={() =>
                                void handleModeChange(index, mode.value)
                              }
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                isSelected
                                  ? "border-teal-700 bg-teal-700 text-white"
                                  : "border-[var(--border)] bg-[var(--surface)] text-slate-600 hover:bg-[var(--surface-muted)] dark:text-slate-300"
                              } disabled:opacity-60`}
                            >
                              <Icon className="h-3 w-3" />
                              {mode.label}
                            </button>
                          );
                        })}
                      </div>

                      {!isTripClosed ? (
                        <button
                          type="button"
                          onClick={() => openInsertForm(index)}
                          className="ts-press inline-flex items-center gap-1 rounded-full border border-dashed border-teal-700/50 bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950/30"
                        >
                          <Plus className="h-3 w-3" />
                          Insert Stop Here
                        </button>
                      ) : null}
                    </div>

                    {insertAfterIndex === index ? renderInsertForm() : null}
                  </div>
                ) : null}
              </div>
            );
          })}

          {insertAfterIndex === routeStops.length - 1 ? renderInsertForm() : null}
        </div>
      )}
    </div>
  );
}
