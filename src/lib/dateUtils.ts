/**
 * Shared datetime formatting and `<input type="datetime-local">` helpers.
 */

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * Formats an ISO timestamp or Date instance into `YYYY-MM-DDTHH:mm` in local time
 * for `<input type="datetime-local">` controls.
 */
export function toDatetimeLocalValue(
  isoOrDate: string | Date | null
): string {
  if (!isoOrDate) return "";
  const date = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(
    date.getDate()
  )}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/**
 * Returns a sensible `<input type="datetime-local">` default clamped to the trip's
 * `[startDate, endDate]` window and optional `minIso` lower bound (e.g., `joined_at`).
 */
export function getDefaultTripDatetimeLocal(
  startDate: string,
  endDate: string,
  options: { defaultTime?: string; minIso?: string | null } = {}
): string {
  const { defaultTime = "12:00", minIso = null } = options;
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(
    now.getDate()
  )}`;

  let candidateLocal: string;
  if (todayStr < startDate) {
    candidateLocal = `${startDate}T${defaultTime}`;
  } else if (todayStr > endDate) {
    candidateLocal = `${endDate}T${defaultTime}`;
  } else {
    candidateLocal = `${todayStr}T${pad2(now.getHours())}:${pad2(
      now.getMinutes()
    )}`;
  }

  if (minIso) {
    const minMs = Date.parse(minIso);
    const candidateMs = Date.parse(candidateLocal);
    if (!Number.isNaN(minMs) && (Number.isNaN(candidateMs) || candidateMs < minMs)) {
      return toDatetimeLocalValue(new Date(minMs));
    }
  }

  return candidateLocal;
}

/**
 * Formats an ISO timestamp as a compact date+time string (`10 Dec, 11:30 am`).
 */
export function formatShortDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Formats an ISO timestamp as a compact day+month string (`13 Dec`).
 */
export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
  });
}

/**
 * Formats a UTC calendar date bucket (`YYYY-MM-DD`) as a short label (`13 Dec`).
 */
export function formatShortUtcDay(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  });
}
