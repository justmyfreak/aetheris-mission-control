/**
 * Workspace events surface that flows from the file watcher → SSE → UI.
 *
 * Phase 1 source: chokidar on `<AETHERIS_WORKSPACE>` (see ./watcher.ts).
 *
 * Phase 2 will add a parallel source: the OpenClaw gateway WebSocket
 * (`/usr/lib/node_modules/openclaw/docs/gateway/protocol.md`). The gateway
 * speaks a richer protocol (handshake, scopes, broadcast events like
 * `session.message`, `session.tool`, `heartbeat`, `tick`, etc.). Mapping
 * those into this same `WorkspaceEvent` union keeps the UI source-agnostic.
 */
export type WorkspaceEventArea =
  | "memory"
  | "docs"
  | "projects"
  | "crew"
  | "system";

export type WorkspaceEventAction = "add" | "change" | "unlink" | "info";

export interface WorkspaceEvent {
  /** Monotonic per-process id; lets clients dedupe across reconnects. */
  id: number;
  /** Epoch ms. */
  ts: number;
  /** Which workspace surface was touched. */
  area: WorkspaceEventArea;
  /** Filesystem-style action. */
  action: WorkspaceEventAction;
  /** Workspace-relative path, e.g. `memory/2026-05-02.md`. */
  path: string;
  /** Slug derived from path basename (`2026-05-02`), when meaningful. */
  slug?: string;
  /** Human-readable one-liner for the EventLog. */
  text: string;
}
