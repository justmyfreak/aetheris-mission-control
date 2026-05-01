import * as React from "react";
import { cn } from "@/lib/utils";

type StatusKind = "active" | "idle" | "error" | "proposed";

export interface StatusDotProps {
  status: StatusKind;
  label?: string;
  className?: string;
}

const statusBg: Record<StatusKind, string> = {
  active: "bg-cyan-400 shadow-[0_0_6px_var(--color-cyan-400)]",
  idle: "bg-gold-500/50",
  error: "bg-hp-from shadow-[0_0_6px_var(--color-hp-from)]",
  proposed: "bg-bone-100/30",
};

const statusText: Record<StatusKind, string> = {
  active: "text-cyan-400",
  idle: "text-bone-100/60",
  error: "text-hp-from",
  proposed: "text-bone-100/50",
};

/**
 * <StatusDot> — 8px square (NOT circle) for pixel-art aesthetic.
 * Optional pixel-font label sits to the right.
 */
export function StatusDot({ status, label, className }: StatusDotProps) {
  return (
    <span
      className={cn("inline-flex items-center gap-2 align-middle", className)}
    >
      <span
        aria-hidden
        className={cn("inline-block h-2 w-2", statusBg[status])}
      />
      {label ? (
        <span
          className={cn(
            "font-pixel text-[9px] uppercase tracking-widest",
            statusText[status],
          )}
        >
          {label}
        </span>
      ) : null}
      <span className="sr-only">{status}</span>
    </span>
  );
}
