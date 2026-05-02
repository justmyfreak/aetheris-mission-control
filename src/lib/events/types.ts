/**
 * Workspace events surface that flows from multiple sources → SSE → UI.
 *
 * Sources:
 * - chokidar on `<AETHERIS_WORKSPACE>` (see ./watcher.ts) — fs activity.
 * - OpenClaw gateway WS (see ./gateway-adapter.ts) — agent/session/tool/etc.
 *
 * Both fan into the same in-process bus (see ./bus.ts) so the UI is
 * source-agnostic. Adding a new source = one more publisher.
 */
export type WorkspaceEventArea =
  | "memory"
  | "docs"
  | "projects"
  | "crew"
  | "system"
  | "gateway"
  | "agent"
  | "session";

export type WorkspaceEventAction =
  // fs verbs
  | "add"
  | "change"
  | "unlink"
  // generic
  | "info"
  | "error"
  // gateway transport
  | "connect"
  | "disconnect"
  | "heartbeat"
  // agent runtime
  | "tool-call"
  | "tool-result"
  | "message"
  | "task-start"
  | "task-end";

export interface WorkspaceEvent {
  /** Monotonic per-process id; lets clients dedupe across reconnects. */
  id: number;
  /** Epoch ms. */
  ts: number;
  /** Which workspace surface was touched. */
  area: WorkspaceEventArea;
  /** Filesystem-style or runtime action. */
  action: WorkspaceEventAction;
  /** Workspace-relative path or session/agent id, e.g. `agent:main:…`. */
  path: string;
  /** Slug derived from path basename (`2026-05-02`), when meaningful. */
  slug?: string;
  /** Human-readable one-liner for the EventLog. */
  text: string;
}
