"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Panel } from "@/components/primitives/panel";
import { NavItem } from "@/components/primitives/nav-item";
import { StatusDot } from "@/components/primitives/status-dot";
import { useEventsStatus } from "@/lib/events/use-events";

interface NavLink {
  label: string;
  href: string;
}

const NAV: NavLink[] = [
  { label: "Overview", href: "/overview" },
  { label: "Memory", href: "/memory" },
  { label: "Docs", href: "/docs" },
  { label: "Projects", href: "/projects" },
  { label: "Team", href: "/team" },
];

/**
 * Persistent left rail. Active state derives from the current pathname so it
 * survives client-side transitions without prop drilling.
 */
export function Sidebar() {
  const pathname = usePathname() ?? "/";
  const streamStatus = useEventsStatus();

  const linkLabel =
    streamStatus === "open"
      ? "workspace: live"
      : streamStatus === "connecting"
        ? "workspace: linking"
        : streamStatus === "closed"
          ? "workspace: closed"
          : "workspace: idle";
  const linkDot =
    streamStatus === "open"
      ? "active"
      : streamStatus === "connecting"
        ? "proposed"
        : "idle";

  const isActive = (href: string): boolean => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <aside className="flex h-full w-[220px] shrink-0 flex-col gap-4 p-4">
      {/* Brand block */}
      <div className="font-pixel select-none px-2 pt-1">
        <div className="text-[12px] uppercase tracking-widest text-flame-400">
          AETHERIS
        </div>
        <div className="mt-1 text-[8px] uppercase tracking-widest text-bone-100/60">
          Mission Control
        </div>
      </div>

      <Panel title="Main menu" className="grow-0">
        <nav className="flex flex-col">
          {NAV.map((item) => (
            <NavItem
              key={item.href}
              label={item.label}
              href={item.href}
              active={isActive(item.href)}
            />
          ))}
        </nav>
      </Panel>

      <div className="grow" />

      <Panel title="System" variant="muted">
        <div className="flex flex-col gap-2 font-mono text-[11px]">
          <StatusDot status={linkDot as "active" | "idle" | "proposed"} label={linkLabel} />
          <span className="font-pixel text-[8px] uppercase tracking-widest text-bone-100/40">
            sse · /api/events
          </span>
        </div>
      </Panel>
    </aside>
  );
}
