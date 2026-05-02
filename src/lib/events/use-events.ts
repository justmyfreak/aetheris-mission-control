"use client";

import { useEventsStore, toLogEvents, type StreamStatus } from "./store";
import type { WorkspaceEvent, WorkspaceEventArea } from "./types";
import type { LogEvent } from "@/components/primitives/event-log";

export type { WorkspaceEvent, WorkspaceEventArea, StreamStatus };

export interface UseEventsOptions {
  area?: WorkspaceEventArea | WorkspaceEventArea[];
  /**
   * Restrict to events whose `path` matches a session key. Today the
   * gateway adapter writes the gateway `sessionKey` into `path` for all
   * `agent` and `session` area events, so this is the canonical
   * per-session filter.
   */
  sessionKey?: string;
  limit?: number;
}

function matchesArea(
  e: WorkspaceEvent,
  filter: WorkspaceEventArea | WorkspaceEventArea[],
): boolean {
  return Array.isArray(filter) ? filter.includes(e.area) : e.area === filter;
}

function filterEvents(
  events: WorkspaceEvent[],
  opts: UseEventsOptions | undefined,
): WorkspaceEvent[] {
  if (!opts) return events;
  const { area, sessionKey } = opts;
  if (!area && !sessionKey) return events;
  return events.filter((e) => {
    if (area && !matchesArea(e, area)) return false;
    if (sessionKey && e.path !== sessionKey) return false;
    return true;
  });
}

/**
 * Subscribe to live workspace events. Pass `area` to filter (e.g. only
 * memory writes on /memory) and/or `sessionKey` to scope to one gateway
 * session (per-crew vitals).
 *
 * Returns the rendered-ready `LogEvent[]` shape consumed by `<EventLog />`.
 */
export function useEvents(opts?: UseEventsOptions): LogEvent[] {
  const events = useEventsStore((s) => s.events);
  return toLogEvents(filterEvents(events, opts), opts?.limit);
}

/**
 * Same filter as `useEvents`, but returns raw `WorkspaceEvent[]` so
 * callers can read `meta` (used by the vitals strip to derive recent
 * tool calls + run state).
 */
export function useRawEvents(opts?: UseEventsOptions): WorkspaceEvent[] {
  const events = useEventsStore((s) => s.events);
  const filtered = filterEvents(events, opts);
  return opts?.limit ? filtered.slice(-opts.limit) : filtered;
}

/** Connection status, for an unobtrusive indicator in the sidebar. */
export function useEventsStatus(): StreamStatus {
  return useEventsStore((s) => s.status);
}
