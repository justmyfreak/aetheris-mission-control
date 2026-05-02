"use client";

import * as React from "react";
import { useEventsStore } from "./store";
import type { WorkspaceEvent } from "./types";

/**
 * <EventsBridge /> — mounted once in the shell layout. Holds the singleton
 * EventSource connection and pumps frames into the zustand store.
 *
 * Renders nothing. Has no props. All consumers read via `useEvents()` /
 * `useEventsStatus()`.
 */
export function EventsBridge(): null {
  const push = useEventsStore((s) => s.push);
  const setStatus = useEventsStore((s) => s.setStatus);

  React.useEffect(() => {
    // Guard against SSR/edge environments without EventSource.
    if (typeof window === "undefined" || typeof EventSource === "undefined") {
      return;
    }

    setStatus("connecting");
    const es = new EventSource("/api/events");

    const onOpen = () => setStatus("open");
    const onMessage = (ev: MessageEvent<string>) => {
      try {
        const data = JSON.parse(ev.data) as WorkspaceEvent;
        push(data);
      } catch {
        // Ignore malformed frames — defensive only; server emits JSON.
      }
    };
    const onError = () => {
      // EventSource auto-reconnects; report status while it's down.
      setStatus("connecting");
    };

    es.addEventListener("open", onOpen);
    es.addEventListener("message", onMessage);
    es.addEventListener("error", onError);

    return () => {
      es.removeEventListener("open", onOpen);
      es.removeEventListener("message", onMessage);
      es.removeEventListener("error", onError);
      es.close();
      setStatus("closed");
    };
  }, [push, setStatus]);

  return null;
}
