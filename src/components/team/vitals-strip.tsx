"use client";

import * as React from "react";
import { Panel } from "@/components/primitives/panel";
import { StatBar } from "@/components/primitives/stat-bar";
import { useRawEvents } from "@/lib/events/use-events";
import type {
  RecentToolCall,
  RunState,
} from "@/lib/events/session-activity";
import type { CrewLiveSnapshot } from "@/lib/events/agent-stats";

const RECENT_LIMIT = 10;

/**
 * Live operations console for one crew member's resolved session.
 *
 * Renders server-seeded initial state (HP/MP, recent tool calls, run
 * state, last error) and then keeps everything fresh by subscribing to
 * the SSE bus filtered to this `sessionKey`. We never poll — every live
 * update rides the same `WorkspaceEvent` stream the EventLog already
 * uses.
 */
export interface VitalsStripProps {
  snapshot: CrewLiveSnapshot;
}

interface DerivedRuntime {
  recentTools: RecentToolCall[];
  runState: RunState;
  lastErrorTs: number | null;
  hpErrorsAdded: number;
}

function deriveFromEvents(
  initial: CrewLiveSnapshot,
  events: ReadonlyArray<{
    ts: number;
    meta?: {
      tool?: string;
      lifecycle?: "start" | "end" | "error";
      toolPhase?: string;
      isError?: boolean;
    };
  }>,
): DerivedRuntime {
  const recent: RecentToolCall[] = [...initial.recentTools];
  let runState: RunState = initial.runState;
  let lastErrorTs = initial.lastErrorTs;
  let hpErrorsAdded = 0;

  for (const e of events) {
    const m = e.meta;
    if (!m) continue;

    // Tool result frames → append to recent and advance error state.
    if (typeof m.tool === "string" && m.toolPhase === "result") {
      const isError = m.isError === true;
      recent.push({
        ts: e.ts,
        name: m.tool,
        phase: m.toolPhase,
        isError,
      });
      // Bound the buffer in client memory just like the server side does.
      if (recent.length > RECENT_LIMIT * 2) {
        recent.splice(0, recent.length - RECENT_LIMIT * 2);
      }
      if (isError) {
        lastErrorTs = e.ts;
        hpErrorsAdded += 1;
      }
      continue;
    }

    // Lifecycle frames → advance run state.
    if (m.lifecycle === "start") {
      runState = { phase: "running", ts: e.ts, detail: m.tool };
    } else if (m.lifecycle === "end") {
      runState = { phase: "idle", ts: e.ts };
    } else if (m.lifecycle === "error") {
      runState = { phase: "errored", ts: e.ts };
      lastErrorTs = e.ts;
      hpErrorsAdded += 1;
    }
  }

  return { recentTools: recent, runState, lastErrorTs, hpErrorsAdded };
}

function formatRelative(ts: number, now: number): string {
  const diff = Math.max(0, now - ts);
  if (diff < 1_000) return "just now";
  const s = Math.floor(diff / 1_000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

function formatClock(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

const runStateClass: Record<RunState["phase"], string> = {
  running: "text-cyan-400",
  idle: "text-bone-100/60",
  errored: "text-flame-400",
};

const runStateGlyph: Record<RunState["phase"], string> = {
  running: "▶",
  idle: "○",
  errored: "⚠",
};

function RunStateLine({ state }: { state: RunState }) {
  const label =
    state.phase === "running"
      ? state.detail
        ? `running: ${state.detail}`
        : "running"
      : state.phase === "errored"
        ? state.detail
          ? `errored: ${state.detail}`
          : "errored"
        : "idle";
  return (
    <div
      className={`font-pixel text-[10px] uppercase tracking-widest ${runStateClass[state.phase]}`}
    >
      <span className="mr-1">{runStateGlyph[state.phase]}</span>
      {label}
    </div>
  );
}

function RecentToolList({ tools }: { tools: RecentToolCall[] }) {
  if (tools.length === 0) {
    return (
      <div className="font-pixel text-[10px] uppercase tracking-widest text-bone-100/40">
        — no tool calls yet —
      </div>
    );
  }
  // Newest first, capped to RECENT_LIMIT.
  const view = tools.slice(-RECENT_LIMIT).reverse();
  return (
    <ul className="space-y-0.5 font-mono text-[11.5px]">
      {view.map((t, i) => (
        <li
          key={`${t.ts}-${i}`}
          className="flex items-center gap-2 leading-tight"
        >
          <span className="font-pixel shrink-0 text-[9px] text-flame-400/80">
            [{formatClock(t.ts)}]
          </span>
          <span className={t.isError ? "text-flame-400" : "text-bone-100"}>
            {t.name}
          </span>
          <span className="font-pixel ml-auto text-[9px] uppercase tracking-widest text-bone-100/40">
            {t.isError ? "error" : t.phase}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function VitalsStrip({ snapshot }: VitalsStripProps) {
  const { sessionKey } = snapshot;

  // Subscribe to live events scoped to this session. When sessionKey is
  // null we still call the hook (stable hook order) but ask for a tiny
  // window since nothing will match anyway.
  const liveEvents = useRawEvents(
    sessionKey
      ? { area: ["agent", "session"], sessionKey, limit: 200 }
      : { area: ["agent", "session"], limit: 0 },
  );

  // Snapshot cutoff: timestamp of the newest fact already encoded in the
  // server-rendered snapshot. Anything stricty newer than this in the
  // SSE replay buffer is genuinely new and should be folded in. This
  // avoids double-counting events that the SSE ring still has from
  // before the server render.
  const snapshotCutoff = React.useMemo(() => {
    let cutoff = 0;
    for (const t of snapshot.recentTools) {
      if (t.ts > cutoff) cutoff = t.ts;
    }
    if (snapshot.runState.ts > cutoff) cutoff = snapshot.runState.ts;
    if (snapshot.lastErrorTs != null && snapshot.lastErrorTs > cutoff) {
      cutoff = snapshot.lastErrorTs;
    }
    return cutoff;
  }, [snapshot]);

  // Re-derive on every event push. Bounded loop, cheap.
  const derived = React.useMemo<DerivedRuntime>(() => {
    if (!sessionKey) {
      return {
        recentTools: snapshot.recentTools,
        runState: snapshot.runState,
        lastErrorTs: snapshot.lastErrorTs,
        hpErrorsAdded: 0,
      };
    }
    const fresh = liveEvents.filter((e) => e.ts > snapshotCutoff);
    return deriveFromEvents(snapshot, fresh);
  }, [liveEvents, snapshot, sessionKey, snapshotCutoff]);

  // Live HP estimate: server snapshot − 10 per error we've seen since.
  // The server is canonical; this is just to keep the bar from looking
  // stale until the page is refreshed.
  const hpDisplay =
    snapshot.hp == null
      ? null
      : Math.max(0, snapshot.hp - 10 * derived.hpErrorsAdded);

  const mpDisplay = snapshot.mp;

  // Wall clock for "Xs ago" copy. 30s tick is plenty.
  const [now, setNow] = React.useState<number>(() => Date.now());
  React.useEffect(() => {
    if (!sessionKey) return;
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, [sessionKey]);

  // Unresolved crew — quiet, honest empty state.
  if (!sessionKey) {
    return (
      <Panel title="Vitals" variant="muted">
        <div className="space-y-2">
          <div className="font-pixel text-[10px] uppercase tracking-widest text-bone-100/50">
            — no active session —
          </div>
          <p className="font-mono text-[11.5px] text-bone-100/60">
            This crew member isn&apos;t backed by a resolvable agent
            session yet. Vitals come online when they&apos;re promoted to
            a live agent.
          </p>
        </div>
      </Panel>
    );
  }

  const totalErrors = (snapshot.hpErrors ?? 0) + derived.hpErrorsAdded;
  const hpTitle =
    snapshot.hpWindowMs != null
      ? `HP · ${totalErrors} error${totalErrors === 1 ? "" : "s"} in last ${Math.round(snapshot.hpWindowMs / 60_000)}m`
      : undefined;
  const mpTitle =
    snapshot.contextTokens != null && snapshot.contextWindow != null
      ? `MP · ${snapshot.contextTokens.toLocaleString()} / ${snapshot.contextWindow.toLocaleString()} tokens`
      : undefined;

  return (
    <Panel title="Vitals" variant="active">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        {/* Left: bars + meta */}
        <div className="space-y-3">
          <div className="space-y-1.5">
            <StatBar
              variant="hp"
              label="HP"
              value={hpDisplay ?? 0}
              max={100}
              showNumeric
              title={hpTitle}
            />
            <StatBar
              variant="mp"
              label="MP"
              value={mpDisplay ?? 0}
              max={100}
              showNumeric
              title={mpTitle}
            />
          </div>

          <RunStateLine state={derived.runState} />

          <div className="space-y-0.5 pt-1">
            <div className="font-pixel text-[9px] uppercase tracking-widest text-bone-100/40">
              session
            </div>
            <div className="break-all font-mono text-[10.5px] text-bone-100/80">
              {sessionKey}
            </div>
          </div>

          <div className="font-pixel text-[9px] uppercase tracking-widest text-bone-100/50">
            {derived.lastErrorTs != null
              ? `last error: ${formatRelative(derived.lastErrorTs, now)}`
              : "no errors in window"}
          </div>
        </div>

        {/* Right: recent tool calls */}
        <div className="space-y-1.5">
          <div className="font-pixel text-[9px] uppercase tracking-widest text-flame-400/80">
            Recent tool calls
          </div>
          <RecentToolList tools={derived.recentTools} />
        </div>
      </div>
    </Panel>
  );
}
