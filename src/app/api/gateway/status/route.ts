import { getGatewayStatus } from "@/lib/events/gateway-status";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Lightweight server→client probe so the sidebar can paint a second
 * connection dot for the gateway adapter without holding open a WS.
 *
 * The SSE feed at `/api/events` already streams live gateway events; this
 * endpoint just exposes the current snapshot for first paint and a
 * cheap status poll.
 */
export async function GET() {
  const snap = getGatewayStatus();
  return Response.json(snap);
}
