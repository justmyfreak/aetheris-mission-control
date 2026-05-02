"use client";

import * as React from "react";
import { EventLog } from "./event-log";
import { useEvents, type WorkspaceEventArea } from "@/lib/events/use-events";

export interface LiveEventLogProps {
  area?: WorkspaceEventArea | WorkspaceEventArea[];
  /** When set, restrict to events whose `path` equals this gateway sessionKey. */
  sessionKey?: string;
  limit?: number;
  className?: string;
}

/**
 * Client wrapper that subscribes to the live workspace event stream and
 * renders the existing `<EventLog />` primitive. Lets server-component
 * pages drop a real-time tail without becoming client components themselves.
 */
export function LiveEventLog({
  area,
  sessionKey,
  limit = 50,
  className,
}: LiveEventLogProps) {
  const events = useEvents({ area, sessionKey, limit });
  return <EventLog events={events} maxVisible={limit} className={className} />;
}
