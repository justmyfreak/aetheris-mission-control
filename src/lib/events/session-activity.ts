import "server-only";
import { errorCountInWindow } from "./agent-errors";

/**
 * Per-session activity ringbuffer — feeds the live vitals on
 * `/team/[slug]` and the `/sessions` debug index.
 *
 * Sibling of `./agent-errors.ts`. Split of responsibility:
 *  - `agent-errors.ts` owns the rolling 15-min error window that drives
 *    HP. Counts only.
 *  - this file owns the human-readable activity tail: recent tool calls,
 *    derived run state, and the union of sessionKeys we've ever seen.
 *
 * State kept:
 *  - `recentTools[sessionKey]` — last `RECENT_TOOLS_CAP` tool result
 *    frames (success and error) in time order.
 *  - `runState[sessionKey]` — derived from agent lifecycle frames:
 *    `"running" | "idle" | "errored"` plus the last tool name we saw
 *    on a `start` frame so the UI can show "running: <tool>".
 *
 * Sources fed in by `gateway-adapter.ts`:
 *  - `session.tool` `result` frames → `recordSessionTool`.
 *  - `agent` `lifecycle` frames (`start | end | error`) →
 *    `recordSessionLifecycle`.
 *
 * Module-singleton via `globalThis` so HMR doesn't lose history.
 */

export const RECENT_TOOLS_CAP = 20;

export interface RecentToolCall {
  ts: number;
  /** Tool name, e.g. "exec", "read", "edit". */
  name: string;
  /** Always "result" today — kept for forward-compat. */
  phase: string;
  isError: boolean;
}

export type RunPhase = "running" | "idle" | "errored";

export interface RunState {
  phase: RunPhase;
  /** When we last saw a lifecycle frame. */
  ts: number;
  /** Tool / run id when running, error string when errored. Optional. */
  detail?: string;
}

interface ActivityBuckets {
  recentTools: Map<string, RecentToolCall[]>;
  runState: Map<string, RunState>;
}

declare global {
  var __aetherisSessionActivity: ActivityBuckets | undefined;
}

const buckets: ActivityBuckets = (globalThis.__aetherisSessionActivity ??= {
  recentTools: new Map(),
  runState: new Map(),
});

/**
 * Append a tool result frame for a session. No-ops on missing sessionKey —
 * we never fabricate attribution.
 */
export function recordSessionTool(
  sessionKey: string | null | undefined,
  name: string,
  phase: string,
  isError: boolean,
  ts: number = Date.now(),
): void {
  if (!sessionKey) return;
  const arr = buckets.recentTools.get(sessionKey) ?? [];
  arr.push({ ts, name, phase, isError });
  if (arr.length > RECENT_TOOLS_CAP) {
    arr.splice(0, arr.length - RECENT_TOOLS_CAP);
  }
  buckets.recentTools.set(sessionKey, arr);
}

/**
 * Update the per-session run state from an agent lifecycle frame.
 * `phase` is one of `start | end | error` as emitted by the gateway.
 *
 * Mapping:
 *  - `start` → running (clears prior errored state — a new run starting
 *    means the agent is alive again)
 *  - `end`   → idle
 *  - `error` → errored (latches until the next `start`)
 */
export function recordSessionLifecycle(
  sessionKey: string | null | undefined,
  phase: string,
  detail?: string,
  ts: number = Date.now(),
): void {
  if (!sessionKey) return;
  let mapped: RunPhase;
  switch (phase) {
    case "start":
      mapped = "running";
      break;
    case "end":
      mapped = "idle";
      break;
    case "error":
      mapped = "errored";
      break;
    default:
      return; // unknown phase — ignore
  }
  buckets.runState.set(sessionKey, { phase: mapped, ts, detail });
}

/**
 * Read the most recent tool calls for a session. Newest last (insertion
 * order). Returns a fresh array — callers are free to slice/reverse.
 */
export function recentToolsForSession(
  sessionKey: string,
  limit: number = RECENT_TOOLS_CAP,
): RecentToolCall[] {
  const arr = buckets.recentTools.get(sessionKey);
  if (!arr || arr.length === 0) return [];
  return arr.slice(-limit);
}

/**
 * Read the current run state for a session. Returns a synthetic `idle`
 * state when we've never seen a lifecycle frame — UI can use the absence
 * of `ts` to render "no activity yet" if it cares to distinguish.
 */
export function runStateForSession(sessionKey: string): RunState {
  return (
    buckets.runState.get(sessionKey) ?? {
      phase: "idle",
      ts: 0,
    }
  );
}

/**
 * Most recent error timestamp for a session — read straight from the tool
 * ringbuffer. Returns `null` when there's no error in the buffer. The
 * vitals strip uses this for the "last error" caption; the rolling
 * 15-min HP window in `agent-errors.ts` is a separate concern (it
 * counts, this file just reports the most recent timestamp).
 */
export function lastErrorTsForSession(sessionKey: string): number | null {
  const arr = buckets.recentTools.get(sessionKey);
  if (!arr || arr.length === 0) return null;
  for (let i = arr.length - 1; i >= 0; i--) {
    if (arr[i].isError) return arr[i].ts;
  }
  return null;
}

export interface SessionSummary {
  sessionKey: string;
  /** Last activity ts we've seen for this session (any frame). */
  lastActivityTs: number;
  /** Current derived run state. */
  runState: RunState;
  /** Recent error count inside the rolling HP window. */
  recentErrors: number;
  /** Last tool name we saw, if any. */
  lastTool?: string;
}

/**
 * Enumerate every sessionKey the gateway adapter has touched in this
 * process. Drawn from the ringbuffer + run-state maps — never
 * fabricated. Empty list when the adapter hasn't seen anything yet.
 *
 * Used by the `/sessions` debug index. No filtering, no sorting — caller
 * decides.
 */
export function listSessionSummaries(): SessionSummary[] {
  const keys = new Set<string>();
  for (const k of buckets.recentTools.keys()) keys.add(k);
  for (const k of buckets.runState.keys()) keys.add(k);

  const out: SessionSummary[] = [];
  for (const key of keys) {
    const tools = buckets.recentTools.get(key);
    const run = buckets.runState.get(key);
    const lastTool = tools && tools.length > 0 ? tools[tools.length - 1] : null;
    const lastToolTs = lastTool ? lastTool.ts : 0;
    const lastRunTs = run ? run.ts : 0;
    out.push({
      sessionKey: key,
      lastActivityTs: Math.max(lastToolTs, lastRunTs),
      runState: run ?? { phase: "idle", ts: 0 },
      recentErrors: errorCountInWindow(key),
      lastTool: lastTool?.name,
    });
  }
  return out;
}
