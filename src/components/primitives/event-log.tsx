"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Panel } from "./panel";

export type EventKind = "info" | "warn" | "ok";

export interface LogEvent {
  id: string;
  timestamp: number;
  text: string;
  kind: EventKind;
}

export interface EventLogProps {
  events: LogEvent[];
  maxVisible?: number;
  className?: string;
}

const kindColor: Record<EventKind, string> = {
  info: "text-bone-100",
  warn: "text-flame-400",
  ok: "text-cyan-400",
};

function formatTime(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

/**
 * <EventLog> — dialogue-box style scrolling log.
 * Auto-scrolls to bottom when new events arrive.
 */
export function EventLog({
  events,
  maxVisible,
  className,
}: EventLogProps) {
  const scrollRef = React.useRef<HTMLDivElement>(null);

  const visible = React.useMemo(() => {
    if (!maxVisible || events.length <= maxVisible) return events;
    return events.slice(-maxVisible);
  }, [events, maxVisible]);

  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [visible]);

  return (
    <Panel className={cn("w-full", className)}>
      <div
        ref={scrollRef}
        className="h-[120px] overflow-y-auto pr-1 font-mono text-[12px] leading-relaxed"
      >
        {visible.length === 0 ? (
          <div className="font-pixel text-[9px] uppercase text-bone-100/40">
            — no events —
          </div>
        ) : (
          visible.map((e) => (
            <div
              key={e.id}
              className={cn("flex items-start gap-2", kindColor[e.kind])}
            >
              <span className="font-pixel shrink-0 text-[9px] text-flame-400/80">
                [{formatTime(e.timestamp)}]
              </span>
              <span className="break-words">{e.text}</span>
            </div>
          ))
        )}
      </div>
    </Panel>
  );
}
