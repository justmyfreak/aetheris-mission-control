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

type GatewayState =
  | "idle"
  | "connecting"
  | "connected"
  | "disconnected"
  | "error";

/**
 * Polls `/api/gateway/status` so the sidebar can show a second dot for
 * the gateway WS adapter alongside the workspace SSE dot.
 *
 * Polling (vs holding another live connection) is intentional: the SSE
 * feed already pushes live `gateway:` events into the activity log, so
 * this is just for the sidebar light. 5s cadence is plenty.
 */
function useGatewayStatus(): GatewayState {
  const [state, setState] = React.useState<GatewayState>("idle");

  React.useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function tick(): Promise<void> {
      try {
        const res = await fetch("/api/gateway/status", { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { status?: GatewayState };
        if (!cancelled && data.status) setState(data.status);
      } catch {
        if (!cancelled) setState("error");
      } finally {
        if (!cancelled) timer = setTimeout(tick, 5_000);
      }
    }

    void tick();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  return state;
}

/**
 * Persistent left rail. Active state derives from the current pathname so it
 * survives client-side transitions without prop drilling.
 */
export function Sidebar() {
  const pathname = usePathname() ?? "/";
  const streamStatus = useEventsStatus();
  const gatewayState = useGatewayStatus();

  const wsLabel =
    streamStatus === "open"
      ? "workspace: live"
      : streamStatus === "connecting"
        ? "workspace: linking"
        : streamStatus === "closed"
          ? "workspace: closed"
          : "workspace: idle";
  const wsDot =
    streamStatus === "open"
      ? "active"
      : streamStatus === "connecting"
        ? "proposed"
        : "idle";

  const gwLabel =
    gatewayState === "connected"
      ? "gateway: live"
      : gatewayState === "connecting"
        ? "gateway: linking"
        : gatewayState === "disconnected"
          ? "gateway: down"
          : gatewayState === "error"
            ? "gateway: error"
            : "gateway: idle";
  const gwDot =
    gatewayState === "connected"
      ? "active"
      : gatewayState === "connecting"
        ? "proposed"
        : gatewayState === "error" || gatewayState === "disconnected"
          ? "error"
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
          <StatusDot
            status={wsDot as "active" | "idle" | "proposed"}
            label={wsLabel}
          />
          <StatusDot
            status={gwDot as "active" | "idle" | "proposed" | "error"}
            label={gwLabel}
          />
          <span className="font-pixel text-[8px] uppercase tracking-widest text-bone-100/40">
            sse · /api/events
          </span>
        </div>
      </Panel>
    </aside>
  );
}
