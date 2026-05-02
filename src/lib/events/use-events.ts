"use client";

import { useEventsStore, toLogEvents, type StreamStatus } from "./store";
import type { WorkspaceEvent, WorkspaceEventArea } from "./types";
import type { LogEvent } from "@/components/primitives/event-log";

export type { WorkspaceEvent, WorkspaceEventArea, StreamStatus };

/**
 * Subscribe to live workspace events. Pass `area` to filter
 * (e.g. only memory writes on /memory).
 *
 * Returns the rendered-ready `LogEvent[]` shape consumed by `<EventLog />`.
 */
export function useEvents(opts?: {
  area?: WorkspaceEventArea | WorkspaceEventArea[];
  limit?: number;
}): LogEvent[] {
  const events = useEventsStore((s) => s.events);
  const filter = opts?.area;

  const filtered = !filter
    ? events
    : Array.isArray(filter)
      ? events.filter((e) => filter.includes(e.area))
      : events.filter((e) => e.area === filter);

  return toLogEvents(filtered, opts?.limit);
}

/** Connection status, for an unobtrusive indicator in the sidebar. */
export function useEventsStatus(): StreamStatus {
  return useEventsStore((s) => s.status);
}
