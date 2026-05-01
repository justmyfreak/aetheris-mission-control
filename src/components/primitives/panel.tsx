import * as React from "react";
import { cn } from "@/lib/utils";

type PanelVariant = "default" | "active" | "muted";

export interface PanelProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  variant?: PanelVariant;
  children: React.ReactNode;
}

/**
 * <Panel> — gold double-frame container with corner ornaments.
 *
 * Frame structure (outer → inner):
 *   1. Outer ring: 2px solid gold-500
 *   2. ~2px gap (obsidian-900)
 *   3. Inset ring: 1px solid gold-900
 *   4. Body: obsidian-800 background
 *
 * Corner ornaments are bracket glyphs (┌ ┐ └ ┘) absolutely positioned at
 * each corner in flame-400, sized in the pixel font. They visually break the
 * frame and give the JRPG menu feel.
 */
export function Panel({
  title,
  variant = "default",
  className,
  children,
  ...rest
}: PanelProps) {
  const variantOuter =
    variant === "muted"
      ? "border-gold-500/50"
      : "border-gold-500";

  const variantGlow =
    variant === "active"
      ? "shadow-[0_0_12px_var(--color-cyan-400)]"
      : "";

  const ornamentColor =
    variant === "muted" ? "text-flame-400/50" : "text-flame-400";

  return (
    <div
      className={cn(
        "relative border-2 bg-obsidian-900 p-[2px] transition-shadow",
        variantOuter,
        variantGlow,
        className,
      )}
      {...rest}
    >
      {/* Inset ring + body */}
      <div className="relative border border-gold-900 bg-obsidian-800">
        {/* Corner ornaments */}
        <span
          aria-hidden
          className={cn(
            "font-pixel pointer-events-none absolute -top-[6px] -left-[6px] text-[10px] leading-none select-none",
            ornamentColor,
          )}
        >
          ┌
        </span>
        <span
          aria-hidden
          className={cn(
            "font-pixel pointer-events-none absolute -top-[6px] -right-[6px] text-[10px] leading-none select-none",
            ornamentColor,
          )}
        >
          ┐
        </span>
        <span
          aria-hidden
          className={cn(
            "font-pixel pointer-events-none absolute -bottom-[6px] -left-[6px] text-[10px] leading-none select-none",
            ornamentColor,
          )}
        >
          └
        </span>
        <span
          aria-hidden
          className={cn(
            "font-pixel pointer-events-none absolute -bottom-[6px] -right-[6px] text-[10px] leading-none select-none",
            ornamentColor,
          )}
        >
          ┘
        </span>

        {title ? (
          <div
            className={cn(
              "font-pixel border-b border-gold-900/60 px-3 py-2 text-[9px] uppercase tracking-widest",
              variant === "muted" ? "text-flame-400/60" : "text-flame-400",
            )}
          >
            {title}
          </div>
        ) : null}

        <div className="p-3">{children}</div>
      </div>
    </div>
  );
}
