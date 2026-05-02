"use client";

import { create } from "zustand";
import type { WorkspaceEvent } from "./types";
import type { LogEvent } from "@/components/primitives/event-log";

const MAX_BUFFER = 500;

export type StreamStatus = "idle" | "connecting" | "open" | "closed";

interface EventsState {
  events: WorkspaceEvent[];
  lastId: number;
  status: StreamStatus;
  push: (e: WorkspaceEvent) => void;
  setStatus: (s: StreamStatus) => void;
  reset: () => void;
}

/**
 * Single client-side store that all EventLog instances subscribe to. Keeps
 * a bounded ring of recent events plus the current SSE connection status.
 */
export const useEventsStore = create<EventsState>((set) => ({
  events: [],
  lastId: 0,
  status: "idle",
  push: (e) =>
    set((s) => {
      // Drop dupes (replay-on-reconnect can resend events we already have).
      if (e.id <= s.lastId) return s;
      const next =
        s.events.length >= MAX_BUFFER
          ? [...s.events.slice(s.events.length - MAX_BUFFER + 1), e]
          : [...s.events, e];
      return { events: next, lastId: e.id };
    }),
  setStatus: (status) => set({ status }),
  reset: () => set({ events: [], lastId: 0 }),
}));

/**
 * Adapter: project workspace events into the `LogEvent` shape that
 * `<EventLog>` already renders. Keeps the primitive untouched.
 *
 * Empty-text events (e.g. agent `task-start` / `task-end` lifecycle
 * frames pushed onto the bus only so client subscribers can derive
 * run-state) are filtered here — they exist for `meta` consumers,
 * not for the human-readable log.
 */
export function toLogEvents(events: WorkspaceEvent[], limit?: number): LogEvent[] {
  const visible = events.filter((e) => e.text.length > 0);
  const slice = limit ? visible.slice(-limit) : visible;
  return slice.map((e) => ({
    id: String(e.id),
    timestamp: e.ts,
    text: e.text,
    kind:
      e.action === "unlink" || e.action === "error" || e.action === "disconnect"
        ? "warn"
        : e.area === "system" || e.area === "gateway"
          ? "info"
          : "ok",
  }));
}
