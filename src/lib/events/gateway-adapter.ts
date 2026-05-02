import "server-only";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import WebSocket from "ws";
import { publishEvent } from "./bus";
import { setGatewayStatus, type GatewayStatus } from "./gateway-status";
import { recordSessionError } from "./agent-errors";
import {
  recordSessionLifecycle,
  recordSessionTool,
} from "./session-activity";
import type {
  WorkspaceEventAction,
  WorkspaceEventArea,
  WorkspaceEventMeta,
} from "./types";

/**
 * Server-side adapter: opens a loopback WebSocket to the OpenClaw gateway as a
 * trusted backend client and fans broadcast events into the in-process
 * `WorkspaceEvent` bus.
 *
 * Auth: shared-token loopback handshake. The gateway accepts
 * `client.id: "gateway-client"` + `client.mode: "backend"` from loopback
 * without device pairing when a valid `auth.token` is provided
 * (see `/usr/lib/node_modules/openclaw/docs/gateway/protocol.md`,
 * "Trusted same-process backend clients" + "shared-secret gateway auth").
 *
 * The adapter is loopback-only by design. It never accepts inbound traffic;
 * it's a pure outbound consumer of the gateway broadcast stream.
 */

const PROTOCOL_VERSION = 3;
const RECONNECT_MIN_MS = 1_000;
const RECONNECT_MAX_MS = 30_000;
const REQUEST_TIMEOUT_MS = 30_000;

interface ResolvedConfig {
  url: string;
  token?: string;
  password?: string;
}

/**
 * Resolve gateway endpoint + auth from env or `~/.openclaw/openclaw.json`.
 *
 * Priority:
 *  1. `AETHERIS_GATEWAY_URL` / `AETHERIS_GATEWAY_TOKEN` env vars.
 *  2. `~/.openclaw/openclaw.json` (local dev convention).
 *  3. Defaults: `ws://127.0.0.1:18789/`, no token (auth-less gateway).
 */
function resolveConfig(): ResolvedConfig {
  const envUrl = process.env.AETHERIS_GATEWAY_URL;
  const envToken = process.env.AETHERIS_GATEWAY_TOKEN;
  const envPassword = process.env.AETHERIS_GATEWAY_PASSWORD;

  if (envUrl || envToken) {
    return {
      url: envUrl ?? "ws://127.0.0.1:18789/",
      token: envToken,
      password: envPassword,
    };
  }

  // Fall back to the local user's openclaw.json.
  try {
    const p = path.join(os.homedir(), ".openclaw", "openclaw.json");
    const raw = fs.readFileSync(p, "utf8");
    const cfg = JSON.parse(raw) as {
      gateway?: {
        port?: number;
        bind?: string;
        auth?: { mode?: string; token?: string; password?: string };
      };
    };
    const port = cfg.gateway?.port ?? 18789;
    const url = `ws://127.0.0.1:${port}/`;
    const auth = cfg.gateway?.auth ?? {};
    return {
      url,
      token: auth.mode === "token" ? auth.token : undefined,
      password: auth.mode === "password" ? auth.password : undefined,
    };
  } catch {
    return { url: "ws://127.0.0.1:18789/", token: undefined };
  }
}

/**
 * Map an inbound gateway broadcast event to one or more `WorkspaceEvent`s.
 * Returns `null` to drop the event (low-signal noise).
 *
 * The mapping is intentionally narrow: this is the EventLog tail, not a full
 * trace. Bursty deltas (per-keystroke `command_output` updates) are
 * collapsed.
 */
type AgentItemPayload = {
  runId?: string;
  stream?: string;
  sessionKey?: string;
  data?: {
    itemId?: string;
    phase?: string;
    kind?: string;
    title?: string;
    sessionKey?: string;
    sessionId?: string;
    name?: string;
    isError?: boolean;
    error?: string;
    aborted?: boolean;
  };
};

const seenAgentItems = new Set<string>();
const SEEN_CAP = 5_000;

function rememberItem(itemId: string): boolean {
  if (seenAgentItems.has(itemId)) return false;
  seenAgentItems.add(itemId);
  if (seenAgentItems.size > SEEN_CAP) {
    // Drop oldest ~half. Set iteration order is insertion order.
    const drop = Math.floor(seenAgentItems.size / 2);
    let i = 0;
    for (const v of seenAgentItems) {
      if (i++ >= drop) break;
      seenAgentItems.delete(v);
    }
  }
  return true;
}

function shortenTitle(s: string, n = 80): string {
  const oneLine = s.replace(/\s+/g, " ").trim();
  return oneLine.length <= n ? oneLine : oneLine.slice(0, n - 1) + "…";
}

interface MappedEvent {
  area: WorkspaceEventArea;
  action: WorkspaceEventAction;
  path: string;
  text: string;
  slug?: string;
  meta?: WorkspaceEventMeta;
}

function mapBroadcast(event: string, payload: unknown): MappedEvent | null {
  if (!payload || typeof payload !== "object") return null;

  switch (event) {
    case "agent": {
      const p = payload as AgentItemPayload;
      const stream = p.stream;
      const data = p.data;
      if (!data) return null;

      // Each tool/command item produces many `update` deltas as it streams.
      // Collapse to one event per (itemId, phase=start) — i.e. the first
      // sighting of each item — so the EventLog stays readable.
      if (stream === "item" && data.itemId && data.kind === "tool") {
        if (!rememberItem(`tool:${data.itemId}`)) return null;
        const title = shortenTitle(data.title ?? "tool call");
        return {
          area: "agent",
          action: "tool-call",
          path: data.sessionKey ?? p.sessionKey ?? p.runId ?? "",
          text: `tool: ${title}`,
          meta: { tool: data.name ?? title },
        };
      }
      // Lifecycle frames → surface run state for the per-session vitals
      // strip. Errors additionally feed the HP counter.
      if (stream === "lifecycle" && data.phase) {
        const sessionKey = data.sessionKey ?? p.sessionKey ?? "";
        const phase = data.phase;
        if (
          sessionKey &&
          (phase === "start" || phase === "end" || phase === "error")
        ) {
          recordSessionLifecycle(
            sessionKey,
            phase,
            phase === "error" ? data.error : data.name,
          );
        }
        if (phase === "error") {
          if (sessionKey) recordSessionError(sessionKey, "lifecycle");
          const detail = data.error
            ? shortenTitle(data.error, 60)
            : "run failed";
          return {
            area: "agent",
            action: "error",
            path: sessionKey || p.runId || "",
            text: `run error: ${detail}`,
            meta: { lifecycle: "error" },
          };
        }
        // start/end: don't spam the activity tail (start arrives on every
        // turn) but do propagate via meta on a low-noise event so the
        // vitals client can derive run state. We piggyback on the
        // `agent` area with action: "task-start" / "task-end".
        return {
          area: "agent",
          action: phase === "start" ? "task-start" : "task-end",
          path: sessionKey || p.runId || "",
          // Empty text — lifecycle ticks are noise in the EventLog.
          // The store still drops these into the buffer (for sessionKey
          // filter consumers), but EventLog visually swallows blank
          // entries. (Confirmed below by extending toLogEvents.)
          text: "",
          meta: {
            lifecycle: phase === "start" ? "start" : "end",
            tool: typeof data.name === "string" ? data.name : undefined,
          },
        };
      }
      // Skip `command` and `command_output` streams — they're sub-frames
      // of a tool-call we've already logged.
      return null;
    }

    case "chat": {
      // chat injection, etc — rare, log as-is when it has a sensible shape.
      const p = payload as { event?: string; sessionKey?: string };
      if (!p.event) return null;
      return {
        area: "session",
        action: "message",
        path: p.sessionKey ?? "",
        text: `chat: ${p.event}`,
      };
    }

    case "session.message": {
      const p = payload as {
        sessionKey?: string;
        role?: string;
        text?: string;
      };
      const role = p.role ?? "?";
      const preview = p.text ? shortenTitle(p.text, 60) : "";
      return {
        area: "session",
        action: "message",
        path: p.sessionKey ?? "",
        text: preview ? `${role}: ${preview}` : `${role} message`,
      };
    }

    case "session.tool": {
      // Same payload as `agent` tool events but session-scoped. This is
      // our canonical signal for *tool failures* per session (HP errors)
      // because `data.isError` is reliable on the terminal frame.
      //
      // Observed phases (gateway runtime, May 2026): `start`, `update`,
      // `result`. The `result` frame is terminal and carries
      // `isError: boolean`. We only act on `result`.
      const p = payload as AgentItemPayload;
      const data = p.data;
      if (!data) return null;
      const phase = data.phase;
      if (phase !== "result") return null;
      const sessionKey = data.sessionKey ?? p.sessionKey ?? "";
      const name = data.name ?? "unknown";
      const isError = data.isError === true;

      if (sessionKey) {
        recordSessionTool(sessionKey, name, phase, isError);
        if (isError) recordSessionError(sessionKey, "tool");
      }

      return {
        area: "session",
        action: isError ? "error" : "tool-result",
        path: sessionKey,
        text: `tool result: ${name}${isError ? " (error)" : ""}`,
        meta: { tool: name, toolPhase: phase, isError },
      };
    }

    case "sessions.changed": {
      const p = payload as { sessionKey?: string; reason?: string };
      return {
        area: "session",
        action: "info",
        path: p.sessionKey ?? "",
        text: `session changed${p.reason ? ` · ${p.reason}` : ""}`,
      };
    }

    case "heartbeat": {
      // Don't spam the log with heartbeats — only log if it carries useful
      // signal. Skip otherwise.
      return null;
    }

    case "presence": {
      // Skip — presence updates are too chatty for the activity tail.
      return null;
    }

    case "tick": {
      // Pure transport keepalive.
      return null;
    }

    case "shutdown": {
      return {
        area: "gateway",
        action: "info",
        path: "",
        text: "gateway: shutdown",
      };
    }

    case "exec.approval.requested": {
      const p = payload as { command?: string };
      return {
        area: "agent",
        action: "info",
        path: "",
        text: `approval requested: ${shortenTitle(p.command ?? "(exec)", 60)}`,
      };
    }

    case "exec.approval.resolved": {
      const p = payload as { decision?: string };
      return {
        area: "agent",
        action: "info",
        path: "",
        text: `approval ${p.decision ?? "resolved"}`,
      };
    }

    default:
      return null;
  }
}

interface PendingRequest {
  resolve: (v: unknown) => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
}

class GatewayAdapter {
  private ws: WebSocket | null = null;
  private reconnectMs = RECONNECT_MIN_MS;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private nonce: string | null = null;
  private nextRequestId = 1;
  private pending = new Map<string, PendingRequest>();
  private connectedAt = 0;
  private cfg = resolveConfig();
  private stopped = false;

  start(): void {
    if (this.ws) return;
    this.connect();
  }

  /**
   * Issue an RPC. Used by the agent-stats poller to call `sessions.usage`
   * etc. Resolves with `payload` on `ok:true`, rejects on `ok:false`.
   * Throws if not currently connected.
   */
  async call<T = unknown>(method: string, params: unknown): Promise<T> {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error("gateway not connected");
    }
    const id = String(this.nextRequestId++);
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`gateway rpc ${method} timed out`));
      }, REQUEST_TIMEOUT_MS);
      this.pending.set(id, {
        resolve: resolve as (v: unknown) => void,
        reject,
        timer,
      });
      try {
        this.ws!.send(JSON.stringify({ type: "req", id, method, params }));
      } catch (err) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }

  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN && this.connectedAt > 0;
  }

  private connect(): void {
    if (this.stopped) return;
    this.setStatus("connecting");
    let ws: WebSocket;
    try {
      ws = new WebSocket(this.cfg.url);
    } catch (err) {
      this.publishStatus(
        "error",
        `gateway: connect failed (${err instanceof Error ? err.message : String(err)})`,
      );
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;
    this.nonce = null;

    ws.on("open", () => {
      // Wait for connect.challenge before sending our connect frame.
    });

    ws.on("message", (data) => this.onFrame(data.toString()));

    ws.on("error", (err) => {
      this.publishStatus("error", `gateway: ws error · ${err.message}`);
    });

    ws.on("close", (code, reason) => {
      const wasConnected = this.connectedAt > 0;
      this.connectedAt = 0;
      this.ws = null;
      this.failPending(new Error("gateway connection closed"));
      if (wasConnected) {
        this.publishStatus(
          "disconnected",
          `gateway: disconnected (${code}${reason?.toString() ? ` ${reason.toString()}` : ""})`,
        );
        // Successful connect → reset backoff.
        this.reconnectMs = RECONNECT_MIN_MS;
      }
      this.scheduleReconnect();
    });
  }

  private onFrame(text: string): void {
    let msg: unknown;
    try {
      msg = JSON.parse(text);
    } catch {
      return;
    }
    if (!msg || typeof msg !== "object") return;
    const m = msg as { type?: string };

    if (m.type === "event") {
      const ev = m as { event?: string; payload?: unknown };
      if (ev.event === "connect.challenge") {
        const payload = ev.payload as { nonce?: string } | undefined;
        if (payload?.nonce) {
          this.nonce = payload.nonce;
          this.sendConnect();
        }
        return;
      }
      // Live broadcast.
      this.handleBroadcast(ev.event ?? "", ev.payload);
      return;
    }

    if (m.type === "res") {
      const res = m as {
        id?: string;
        ok?: boolean;
        payload?: unknown;
        error?: { code?: string; message?: string };
      };
      const id = res.id ?? "";
      // Connect res is special.
      if (id === "connect") {
        if (res.ok) {
          this.onHelloOk();
        } else {
          this.publishStatus(
            "error",
            `gateway: connect rejected · ${res.error?.code ?? "?"} ${res.error?.message ?? ""}`,
          );
          // Don't auto-retry an auth failure too aggressively — bump backoff.
          this.reconnectMs = Math.min(this.reconnectMs * 2, RECONNECT_MAX_MS);
          this.ws?.close(1008, "connect rejected");
        }
        return;
      }
      const pending = this.pending.get(id);
      if (!pending) return;
      this.pending.delete(id);
      clearTimeout(pending.timer);
      if (res.ok) pending.resolve(res.payload);
      else
        pending.reject(
          new Error(
            `${res.error?.code ?? "ERR"}: ${res.error?.message ?? "rpc error"}`,
          ),
        );
    }
  }

  private sendConnect(): void {
    if (!this.ws || !this.nonce) return;
    const auth: { token?: string; password?: string } = {};
    if (this.cfg.token) auth.token = this.cfg.token;
    if (this.cfg.password) auth.password = this.cfg.password;

    const params = {
      minProtocol: PROTOCOL_VERSION,
      maxProtocol: PROTOCOL_VERSION,
      client: {
        id: "gateway-client",
        version: "0.1.0",
        platform: process.platform,
        mode: "backend",
      },
      role: "operator",
      // operator.read covers chat/agent/session broadcast frames per the
      // protocol's broadcast scoping rules.
      scopes: ["operator.read"],
      caps: [],
      commands: [],
      permissions: {},
      auth: this.cfg.token || this.cfg.password ? auth : undefined,
      locale: "en-US",
      userAgent: "aetheris-mission-control/0.1.0",
    };

    try {
      this.ws.send(
        JSON.stringify({ type: "req", id: "connect", method: "connect", params }),
      );
    } catch (err) {
      this.publishStatus(
        "error",
        `gateway: send connect failed · ${err instanceof Error ? err.message : String(err)}`,
      );
      this.ws?.close();
    }
  }

  private onHelloOk(): void {
    this.connectedAt = Date.now();
    this.publishStatus("connected", "gateway: connected");
    // Subscribe to session-scoped events so we receive `session.tool`
    // (with `data.isError`) and `sessions.changed` frames. Without this,
    // the gateway only sends us `agent` broadcasts — enough for the
    // EventLog tail but not for per-session error attribution.
    this.call<{ subscribed?: boolean }>("sessions.subscribe", {}).catch(
      (err) => {
        this.publishStatus(
          "error",
          `gateway: sessions.subscribe failed · ${err instanceof Error ? err.message : String(err)}`,
        );
      },
    );
  }

  private handleBroadcast(event: string, payload: unknown): void {
    const mapped = mapBroadcast(event, payload);
    if (!mapped) return;
    publishEvent(mapped);
  }

  private publishStatus(state: GatewayStatus, text: string): void {
    setGatewayStatus(state);
    publishEvent({
      area: "gateway",
      action:
        state === "connected"
          ? "connect"
          : state === "disconnected"
            ? "disconnect"
            : state === "error"
              ? "error"
              : "info",
      path: "",
      text,
    });
  }

  private setStatus(state: GatewayStatus): void {
    setGatewayStatus(state);
  }

  private scheduleReconnect(): void {
    if (this.stopped) return;
    if (this.reconnectTimer) return;
    const delay = this.reconnectMs;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.reconnectMs = Math.min(this.reconnectMs * 2, RECONNECT_MAX_MS);
      this.connect();
    }, delay);
  }

  private failPending(err: Error): void {
    for (const [, p] of this.pending) {
      clearTimeout(p.timer);
      p.reject(err);
    }
    this.pending.clear();
  }
}

declare global {
  var __aetherisGatewayAdapter: GatewayAdapter | undefined;
}

function getAdapter(): GatewayAdapter {
  if (!globalThis.__aetherisGatewayAdapter) {
    globalThis.__aetherisGatewayAdapter = new GatewayAdapter();
  }
  return globalThis.__aetherisGatewayAdapter;
}

/**
 * Boot the gateway adapter exactly once for this Node.js process. Idempotent.
 * Called from `instrumentation.ts` `register()`.
 */
export function startGatewayAdapter(): void {
  getAdapter().start();
}

/** RPC handle for callers that need to issue gateway methods (e.g. usage). */
export async function gatewayCall<T = unknown>(
  method: string,
  params: unknown,
): Promise<T> {
  return getAdapter().call<T>(method, params);
}

export function gatewayConnected(): boolean {
  return getAdapter().isConnected();
}
