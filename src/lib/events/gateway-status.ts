import "server-only";

/**
 * Server-side connection state for the gateway WS adapter.
 *
 * The adapter writes here; the `/api/gateway/status` route reads here.
 * Module-singleton via `globalThis` so HMR / multiple route handlers in
 * dev share the same value.
 */

export type GatewayStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "disconnected"
  | "error";

interface GatewayStatusGlobals {
  status: GatewayStatus;
  since: number;
}

declare global {
  var __aetherisGatewayStatus: GatewayStatusGlobals | undefined;
}

const slot: GatewayStatusGlobals = (globalThis.__aetherisGatewayStatus ??= {
  status: "idle",
  since: Date.now(),
});

export function setGatewayStatus(next: GatewayStatus): void {
  if (slot.status === next) return;
  slot.status = next;
  slot.since = Date.now();
}

export function getGatewayStatus(): { status: GatewayStatus; since: number } {
  return { status: slot.status, since: slot.since };
}
