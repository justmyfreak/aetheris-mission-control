import { Topbar } from "@/components/shell/topbar";
import { Panel } from "@/components/primitives/panel";
import { StatusDot } from "@/components/primitives/status-dot";
import { listSessionSummaries } from "@/lib/events/session-activity";

/**
 * `/sessions` — debug index of every gateway sessionKey this Mission
 * Control process has observed. URL-only surface: not in the sidebar,
 * not promoted anywhere. Useful when the activity-tail goes weird and
 * you want to see what raw keys the adapter has been fed.
 *
 * Source: in-process `listSessionSummaries()` from `session-activity.ts`.
 * No mock data — when nothing has been seen, the table is empty.
 */
export const dynamic = "force-dynamic";

function fmtRel(ts: number): string {
  if (!ts) return "—";
  const delta = Date.now() - ts;
  if (delta < 0) return "just now";
  if (delta < 60_000) return `${Math.floor(delta / 1_000)}s ago`;
  if (delta < 3_600_000) return `${Math.floor(delta / 60_000)}m ago`;
  if (delta < 86_400_000) return `${Math.floor(delta / 3_600_000)}h ago`;
  return `${Math.floor(delta / 86_400_000)}d ago`;
}

function phaseDot(phase: string): "active" | "idle" | "error" | "proposed" {
  switch (phase) {
    case "running":
      return "active";
    case "errored":
      return "error";
    case "idle":
      return "idle";
    default:
      return "proposed";
  }
}

export default async function SessionsDebugPage() {
  const rows = listSessionSummaries().sort(
    (a, b) => b.lastActivityTs - a.lastActivityTs,
  );

  return (
    <>
      <Topbar
        title="Sessions · debug"
        subtitle={`${rows.length} session${rows.length === 1 ? "" : "s"} touched · URL-only surface`}
      />
      <div className="flex-1 space-y-4 overflow-auto p-6">
        <Panel title="Adapter sessions">
          {rows.length === 0 ? (
            <p className="font-pixel text-[10px] uppercase tracking-widest text-bone-100/50">
              — adapter hasn&apos;t seen any sessions yet —
            </p>
          ) : (
            <ul className="divide-y divide-gold-900/40 font-mono text-[12px]">
              {rows.map((r) => (
                <li
                  key={r.sessionKey}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2"
                >
                  <span className="min-w-0 flex-1 break-all text-bone-100">
                    {r.sessionKey}
                  </span>
                  <StatusDot
                    status={phaseDot(r.runState.phase)}
                    label={r.runState.phase}
                  />
                  <span className="font-pixel w-20 shrink-0 text-right text-[9px] uppercase tracking-widest text-bone-100/60">
                    {fmtRel(r.lastActivityTs)}
                  </span>
                  <span
                    className="font-pixel w-20 shrink-0 text-right text-[9px] uppercase tracking-widest"
                    title="recent errors in HP window"
                  >
                    <span
                      className={
                        r.recentErrors > 0
                          ? "text-hp-from"
                          : "text-bone-100/40"
                      }
                    >
                      err {r.recentErrors}
                    </span>
                  </span>
                  <span className="font-pixel w-28 shrink-0 truncate text-right text-[9px] uppercase tracking-widest text-bone-100/50">
                    {r.lastTool ?? "—"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <p className="font-pixel text-[8px] uppercase tracking-widest text-bone-100/40">
          source: in-process gateway adapter · sortable by last-activity
          (newest first) · resets on server restart
        </p>
      </div>
    </>
  );
}
