import "server-only";
import { gatewayCall, gatewayConnected } from "./gateway-adapter";
import { hpForSession, HP_WINDOW_MS } from "./agent-errors";
import {
  recentToolsForSession,
  runStateForSession,
  lastErrorTsForSession,
  type RecentToolCall,
  type RunState,
} from "./session-activity";

/**
 * Per-agent runtime stats — HP (recent error rate) and MP (context headroom).
 *
 * Read paths today:
 * - **HP** = `100 − 10 × errors_in_last_15min`, clamped 0..100. Errors are
 *   counted per gateway `sessionKey` from the gateway-adapter as it sees
 *   them. Each error ages out 15min after it happened, so HP heals on
 *   its own. Sources: `session.tool` frames with `data.isError === true`
 *   (tool failure) and `agent` `lifecycle` frames with `phase === "error"`
 *   (run failure). See ./agent-errors.ts for rationale.
 * - **MP** = context headroom. Pulled from the gateway's
 *   `sessions.usage.timeseries` for the agent's primary session. The
 *   most recent point's `input + cacheRead + cacheWrite` is the live
 *   prompt size; compare against the model's window.
 *
 * Crew → session mapping is intentionally dumb today: only crew members
 * with `promoted_to_agent: true` and `slug === "hector"` map to the real
 * `main` agent's principal Telegram session. Everyone else returns null
 * stats (UI keeps the 0/empty bars). When other crew get promoted to
 * dedicated agents, extend `resolvePrimarySession` here.
 */

export interface AgentStats {
  /** Crew slug, e.g. "hector". */
  slug: string;
  /** Resolved gateway session key, if any. */
  sessionKey: string | null;
  /** 0..100 health, or null when no data. */
  hp: number | null;
  /** Recent error count feeding HP (for tooltips). */
  hpErrors?: number;
  /** Window (ms) the error count is rolled over. */
  hpWindowMs?: number;
  /** 0..100 context headroom %, or null when no data. */
  mp: number | null;
  /** Most recent prompt size (tokens) for diagnostics. */
  contextTokens?: number;
  /** Model context-window the MP % is relative to. */
  contextWindow?: number;
  /** Provider/model in use. */
  model?: string;
}

/**
 * Richer per-crew snapshot used by the `/team/[slug]` vitals strip. Same
 * resolution rules as `AgentStats` (only crew with a real session
 * resolve), but adds the per-session activity data needed for the live
 * console: recent tool calls, current run state, last-error timestamp.
 */
export interface CrewLiveSnapshot extends AgentStats {
  /** Last ~20 tool result frames for this session, oldest first. */
  recentTools: RecentToolCall[];
  /** Current agent run state derived from lifecycle frames. */
  runState: RunState;
  /** Epoch ms of the most recent error, or null when no errors known. */
  lastErrorTs: number | null;
}

/** Best-effort context-window lookup for the models we care about. */
const CONTEXT_WINDOWS: Record<string, number> = {
  "anthropic/claude-opus-4-7": 200_000,
  "anthropic/claude-sonnet-4-5": 200_000,
  "anthropic/claude-3-5-sonnet": 200_000,
  "anthropic/claude-3-5-haiku": 200_000,
  "openai/gpt-4o": 128_000,
  "openai/gpt-4-turbo": 128_000,
};

function windowFor(model?: string): number | undefined {
  if (!model) return undefined;
  return (
    CONTEXT_WINDOWS[model] ??
    CONTEXT_WINDOWS[model.replace(/^anthropic\//, "anthropic/")] ??
    undefined
  );
}

interface SessionsListResponse {
  sessions?: Array<{
    key: string;
    sessionId?: string;
    channel?: string;
    chatType?: string;
    updatedAt?: number;
  }>;
}

interface UsageTimeseriesResponse {
  sessionId?: string;
  points?: Array<{
    timestamp: number;
    input: number;
    output: number;
    cacheRead: number;
    cacheWrite: number;
  }>;
}

interface SessionsUsageResponse {
  sessions?: Array<{
    key: string;
    model?: string;
    modelProvider?: string;
  }>;
}

/**
 * Pick the principal session for a crew slug. v1: only `hector` resolves.
 * Returns the most recently active `direct` Telegram session for `agent:main`,
 * which is the principal's chat with Hector.
 */
async function resolvePrimarySession(slug: string): Promise<{
  key: string;
  model?: string;
} | null> {
  if (slug !== "hector") return null;

  const list = (await gatewayCall<SessionsListResponse>(
    "sessions.list",
    {},
  )) ?? {};
  // Prefer the principal's Telegram DM (most recent), falling back to the
  // webchat `agent:main:main` session, falling back to whatever else.
  const telegram = (list.sessions ?? [])
    .filter((s) => s.key.startsWith("agent:main:telegram:direct:"))
    .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  const webchat = (list.sessions ?? []).find((s) => s.key === "agent:main:main");
  const top = telegram[0] ?? webchat ?? null;
  if (!top) return null;

  // Best-effort model lookup from sessions.usage (cheap, returns the same
  // index used by the usage screen).
  let model: string | undefined;
  try {
    const usage = (await gatewayCall<SessionsUsageResponse>(
      "sessions.usage",
      {},
    )) ?? {};
    const match = usage.sessions?.find((s) => s.key === top.key);
    if (match?.model && match?.modelProvider) {
      model = `${match.modelProvider}/${match.model}`;
    }
  } catch {
    // non-fatal — model is optional.
  }

  return { key: top.key, model };
}

/**
 * Compute HP/MP for one crew slug. Returns nulls when stats can't be
 * produced — never invents data.
 */
export async function statsForCrew(slug: string): Promise<AgentStats> {
  const empty: AgentStats = { slug, sessionKey: null, hp: null, mp: null };
  if (!gatewayConnected()) return empty;

  let session: { key: string; model?: string } | null;
  try {
    session = await resolvePrimarySession(slug);
  } catch {
    return empty;
  }
  if (!session) return empty;

  // HP: rolling 15-min error window for this session.
  // (Empty window → 100 / clean, no fabrication: a session that has
  // never been observed has 0 errors, which is the same outcome.)
  const { hp, errors: hpErrors } = hpForSession(session.key);

  // MP: pull the timeseries and read the last point.
  let contextTokens: number | undefined;
  let mp: number | null = null;
  let win: number | undefined;
  try {
    const ts = (await gatewayCall<UsageTimeseriesResponse>(
      "sessions.usage.timeseries",
      { key: session.key },
    )) ?? {};
    const last = ts.points && ts.points.length > 0
      ? ts.points[ts.points.length - 1]
      : null;
    if (last) {
      contextTokens =
        (last.input ?? 0) + (last.cacheRead ?? 0) + (last.cacheWrite ?? 0);
      win = windowFor(session.model);
      if (win && win > 0) {
        const used = Math.min(contextTokens, win);
        mp = Math.max(0, Math.round(((win - used) / win) * 100));
      }
    }
  } catch {
    // Leave mp as null.
  }

  return {
    slug,
    sessionKey: session.key,
    hp,
    hpErrors,
    hpWindowMs: HP_WINDOW_MS,
    mp,
    contextTokens,
    contextWindow: win,
    model: session.model,
  };
}

/** Batch helper for the team and overview pages. */
export async function statsForAll(slugs: string[]): Promise<Record<string, AgentStats>> {
  const out: Record<string, AgentStats> = {};
  // Serialize — gateway RPCs are fast and we want predictable load.
  for (const slug of slugs) {
    try {
      out[slug] = await statsForCrew(slug);
    } catch {
      out[slug] = { slug, sessionKey: null, hp: null, mp: null };
    }
  }
  return out;
}

/**
 * Server-rendered initial snapshot for `/team/[slug]` vitals. Combines
 * `statsForCrew` with the per-session activity ringbuffer. Returns an
 * empty (but non-null) snapshot when the crew member doesn't resolve to
 * a session — the UI uses `sessionKey === null` as the "no active
 * session" signal.
 */
export async function liveSnapshotForCrew(
  slug: string,
): Promise<CrewLiveSnapshot> {
  const base = await statsForCrew(slug);
  if (!base.sessionKey) {
    return {
      ...base,
      recentTools: [],
      runState: { phase: "idle", ts: 0 },
      lastErrorTs: null,
    };
  }
  return {
    ...base,
    recentTools: recentToolsForSession(base.sessionKey),
    runState: runStateForSession(base.sessionKey),
    lastErrorTs: lastErrorTsForSession(base.sessionKey),
  };
}
