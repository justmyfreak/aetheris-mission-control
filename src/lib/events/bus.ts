import { EventEmitter } from "node:events";
import type { WorkspaceEvent } from "./types";

/**
 * Tiny in-process pub/sub used by the SSE route handler.
 *
 * Module-singleton. Next.js dev mode HMR can re-evaluate modules; we stash the
 * emitter on `globalThis` so subscribers from older closures don't get
 * orphaned. Buffer of recent events lets new SSE clients catch up after
 * reconnects without spinning up a full state replay.
 */

const RING_SIZE = 200;

interface BusGlobals {
  emitter: EventEmitter;
  ring: WorkspaceEvent[];
  nextId: number;
  watcherStarted: boolean;
}

declare global {
  var __aetherisEventBus: BusGlobals | undefined;
}

function init(): BusGlobals {
  const emitter = new EventEmitter();
  // The bus has many short-lived listeners (one per SSE connection). Bump the
  // soft cap so dev tools don't yell about it.
  emitter.setMaxListeners(64);
  return { emitter, ring: [], nextId: 1, watcherStarted: false };
}

const bus: BusGlobals = (globalThis.__aetherisEventBus ??= init());

export function publishEvent(
  e: Omit<WorkspaceEvent, "id" | "ts"> & { ts?: number },
): WorkspaceEvent {
  const full: WorkspaceEvent = {
    ...e,
    id: bus.nextId++,
    ts: e.ts ?? Date.now(),
  };
  bus.ring.push(full);
  if (bus.ring.length > RING_SIZE) bus.ring.splice(0, bus.ring.length - RING_SIZE);
  bus.emitter.emit("event", full);
  return full;
}

export function subscribe(listener: (e: WorkspaceEvent) => void): () => void {
  bus.emitter.on("event", listener);
  return () => bus.emitter.off("event", listener);
}

/**
 * Recent events. Used to seed new SSE clients with a "since" replay so the
 * EventLog isn't empty on first paint and reconnects don't drop events.
 */
export function recentEvents(sinceId = 0): WorkspaceEvent[] {
  if (sinceId <= 0) return bus.ring.slice();
  return bus.ring.filter((e) => e.id > sinceId);
}

export function watcherFlag(): { started: boolean; mark: () => void } {
  return {
    started: bus.watcherStarted,
    mark: () => {
      bus.watcherStarted = true;
    },
  };
}
