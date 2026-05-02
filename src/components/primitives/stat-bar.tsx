import * as React from "react";
import { cn } from "@/lib/utils";

type StatVariant = "hp" | "mp" | "magic";

export interface StatBarProps {
  value: number;
  max: number;
  label?: string;
  variant: StatVariant;
  showNumeric?: boolean;
  className?: string;
  /**
   * Optional native-browser tooltip for the bar. Used by HP variants on
   * /team and /overview to surface the rolling error count + window
   * without bringing in a new tooltip primitive.
   */
  title?: string;
}

const variantFill: Record<StatVariant, string> = {
  hp: "bg-gradient-to-r from-hp-from to-hp-to",
  mp: "bg-gradient-to-r from-mp-from to-mp-to",
  magic: "bg-magic-500",
};

/**
 * <StatBar> — recessed dark slot with gradient fill, JRPG style.
 *
 * - Slot: obsidian-900 with strong inset shadow.
 * - Fill: gradient (hp red→orange, mp blue→cyan) or solid magic.
 * - Numeric: right-aligned `value/max` in pixel font.
 */
export function StatBar({
  value,
  max,
  label,
  variant,
  showNumeric = true,
  className,
  title,
}: StatBarProps) {
  const safeMax = Math.max(1, max);
  const clamped = Math.max(0, Math.min(value, safeMax));
  const pct = (clamped / safeMax) * 100;

  return (
    <div className={cn("flex w-full items-center gap-2", className)} title={title}>
      {label ? (
        <span className="font-pixel w-8 text-[9px] uppercase text-flame-400">
          {label}
        </span>
      ) : null}

      <div
        className="relative h-3 flex-1 overflow-hidden rounded-[1px] bg-obsidian-900"
        style={{
          boxShadow:
            "inset 0 2px 3px rgba(0,0,0,0.7), inset 0 -1px 0 rgba(248,244,232,0.05)",
        }}
        role="meter"
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={clamped}
        aria-label={label ?? variant}
      >
        <div
          className={cn(
            "h-full transition-[width] duration-300 ease-out",
            variantFill[variant],
          )}
          style={{ width: `${pct}%` }}
        />
      </div>

      {showNumeric ? (
        <span className="font-pixel min-w-[64px] text-right text-[9px] tabular-nums text-bone-100">
          {clamped}/{safeMax}
        </span>
      ) : null}
    </div>
  );
}
