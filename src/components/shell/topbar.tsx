import * as React from "react";

export interface TopbarProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}

/**
 * Slim header strip per screen. Pixel-font title in flame, mono subtitle
 * underneath; optional `right` slot for screen-specific controls.
 */
export function Topbar({ title, subtitle, right }: TopbarProps) {
  return (
    <header className="flex items-end justify-between border-b border-gold-900/60 px-6 py-4">
      <div>
        <h1 className="font-pixel text-[14px] uppercase tracking-widest text-flame-400">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-1 font-mono text-[11px] text-bone-100/60">
            {subtitle}
          </p>
        ) : null}
      </div>
      {right ? <div className="flex items-center gap-2">{right}</div> : null}
    </header>
  );
}
