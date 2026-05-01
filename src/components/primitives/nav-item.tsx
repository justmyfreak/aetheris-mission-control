import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface NavItemProps {
  label: string;
  href: string;
  active?: boolean;
  icon?: React.ReactNode;
  className?: string;
}

/**
 * <NavItem> — JRPG menu row.
 *
 * Active: cyan text + cyan glow + ▶ pointer cursor on the left.
 * Inactive: bone text, no cursor, hover lifts to flame-400.
 */
export function NavItem({
  label,
  href,
  active = false,
  icon,
  className,
}: NavItemProps) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "font-pixel group relative flex items-center gap-2 px-2 py-2 text-[10px] uppercase tracking-widest transition-colors",
        active
          ? "text-cyan-400 [text-shadow:0_0_6px_var(--color-cyan-400)]"
          : "text-bone-100 hover:text-flame-400",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "w-3 shrink-0 text-center",
          active ? "text-cyan-400" : "text-transparent",
        )}
      >
        {active ? "▶" : ""}
      </span>
      {icon ? <span className="shrink-0">{icon}</span> : null}
      <span>{label}</span>
    </Link>
  );
}
