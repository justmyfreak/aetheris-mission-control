import "server-only";

/**
 * Rolling per-session error counter — feeds the HP stat on the Team /
 * Overview screens.
 *
 * Sibling of `./session-activity.ts`. Split of responsibility:
 *  - this file owns the rolling 15-min error window (counts only) that
 *    drives HP.
 *  - `session-activity.ts` owns the human-readable activity tail: recent
 *    tool calls, derived run state, and the list of sessionKeys we've
 *    seen (used by the `/sessions` debug index).
 *
 * Records timestamps of agent-attributable error frames keyed by gateway
 * `sessionKey`. Old entries age out automatically so HP "heals" without
 * any external reset.
 *
 * Sources fed in by `gateway-adapter.ts`:
 *  - `session.tool` frames where `data.phase === "result"` and
 *    `data.isError === true` (tool failure). Primary signal — these
 *    arrive on every tool call so attribution + frequency is great.
 *  - `agent` broadcasts where `stream === "lifecycle"` and
 *    `data.phase === "error"` (run-level failure). Secondary signal:
 *    less frequent, but catches whole-run blowups that don't surface
 *    as tool errors. Observed in the wild: rare during normal use.
 *
 * Considered + rejected:
 *  - The adapter's own `gateway: error` self-frames — not agent-attributable
 *    (transport-wide), would falsely punish every crew member equally.
 *  - Generic `chat` events — too noisy / not all errors.
 *  - `agent` `stream === "error"` (seq-gap warnings) — internal protocol
 *    health, not agent intelligence quality.
 *
 * Module-singleton via `globalThis` so HMR doesn't lose history.
 */

export const HP_WINDOW_MS = 15 * 60 * 1_000; // 15 minutes
export const HP_PER_ERROR = 10; // each error knocks 10 off, ages out independently
export const HP_MAX = 100;

interface ErrorRecord {
  ts: number;
  /** "tool" | "lifecycle" — kept for future tooltip detail. */
  kind: string;
}

interface ErrorBuckets {
  /** Map<sessionKey, ErrorRecord[]> — newest pushed onto the end. */
  bySession: Map<string, ErrorRecord[]>;
}

declare global {
  var __aetherisAgentErrors: ErrorBuckets | undefined;
}

const buckets: ErrorBuckets = (globalThis.__aetherisAgentErrors ??= {
  bySession: new Map(),
});

/** Cap per-session history so a runaway session can't grow unbounded. */
const PER_SESSION_CAP = 200;

/**
 * Record an error for a session. No-ops on missing/empty sessionKey — we
 * never fabricate attribution.
 */
export function recordSessionError(
  sessionKey: string | null | undefined,
  kind: "tool" | "lifecycle",
  ts: number = Date.now(),
): void {
  if (!sessionKey) return;
  const arr = buckets.bySession.get(sessionKey) ?? [];
  arr.push({ ts, kind });
  // Cap — drop oldest if we'd grow unbounded.
  if (arr.length > PER_SESSION_CAP) {
    arr.splice(0, arr.length - PER_SESSION_CAP);
  }
  buckets.bySession.set(sessionKey, arr);
}

/**
 * Drop entries older than `windowMs` for a session, returning the surviving
 * records. Side-effect: trims the underlying bucket.
 */
function liveErrors(sessionKey: string, windowMs: number): ErrorRecord[] {
  const arr = buckets.bySession.get(sessionKey);
  if (!arr || arr.length === 0) return [];
  const cutoff = Date.now() - windowMs;
  // Records are inserted in time order, so a single splice trims the head.
  let firstLive = 0;
  while (firstLive < arr.length && arr[firstLive].ts < cutoff) firstLive++;
  if (firstLive > 0) arr.splice(0, firstLive);
  if (arr.length === 0) buckets.bySession.delete(sessionKey);
  return arr;
}

/**
 * How many errors are still inside the rolling window for this session.
 * Returns 0 for unknown sessions — *not* null, because absence-of-errors and
 * absence-of-data are the same thing here from the agent's POV.
 */
export function errorCountInWindow(
  sessionKey: string,
  windowMs: number = HP_WINDOW_MS,
): number {
  return liveErrors(sessionKey, windowMs).length;
}

/**
 * Compute HP from the rolling error count. Pure: callers who already have a
 * count can use `hpFromCount` directly.
 */
export function hpFromCount(count: number): number {
  const drained = Math.min(HP_MAX, count * HP_PER_ERROR);
  return Math.max(0, HP_MAX - drained);
}

/** Convenience for the stats route — count + derived HP in one call. */
export function hpForSession(
  sessionKey: string,
  windowMs: number = HP_WINDOW_MS,
): { hp: number; errors: number; windowMs: number } {
  const errors = errorCountInWindow(sessionKey, windowMs);
  return { hp: hpFromCount(errors), errors, windowMs };
}
