import { NextRequest } from "next/server";
import { recentEvents, subscribe } from "@/lib/events/bus";
import { ensureWatcher } from "@/lib/events/watcher";

/**
 * Server-Sent Events stream of workspace activity.
 *
 * Why SSE (not WS) for Phase 1:
 * - One-way server→client is all the UI needs (the EventLog tail).
 * - Auto-reconnect comes for free with EventSource.
 * - The OpenClaw gateway WS protocol (auth handshake, scope upgrades, device
 *   pairing — see /usr/lib/node_modules/openclaw/docs/gateway/protocol.md)
 *   is too heavy a surface to consume directly from the browser in Phase 1.
 *   When we wire the gateway later, this route can fan its events into the
 *   same `WorkspaceEvent` bus and clients won't notice.
 *
 * Wire format: standard `text/event-stream`. Each frame is one JSON
 * `WorkspaceEvent` payload. Last-Event-ID is honored for replay-on-reconnect.
 */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ENCODER = new TextEncoder();

function frame(id: number, data: unknown): Uint8Array {
  return ENCODER.encode(`id: ${id}\ndata: ${JSON.stringify(data)}\n\n`);
}

function comment(text: string): Uint8Array {
  return ENCODER.encode(`: ${text}\n\n`);
}

export async function GET(req: NextRequest) {
  // Lazy-start the file watcher on first connect. It survives across
  // requests via the bus' global singleton.
  ensureWatcher();

  const lastIdHeader = req.headers.get("last-event-id");
  const lastId = lastIdHeader ? Number(lastIdHeader) : 0;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      // Open frame so the client immediately knows the link is hot.
      controller.enqueue(comment("aetheris stream open"));

      // Replay missed events from the ring buffer (or seed initial tail).
      for (const e of recentEvents(lastId)) {
        controller.enqueue(frame(e.id, e));
      }

      const unsubscribe = subscribe((e) => {
        try {
          controller.enqueue(frame(e.id, e));
        } catch {
          // Controller closed; drop. Cleanup happens in `cancel`.
        }
      });

      // Heartbeat keeps proxies / clients from idling the connection.
      const ping = setInterval(() => {
        try {
          controller.enqueue(comment(`ping ${Date.now()}`));
        } catch {
          // ignore — about to be cancelled
        }
      }, 25_000);

      const onAbort = () => {
        clearInterval(ping);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // already closed
        }
      };

      req.signal.addEventListener("abort", onAbort, { once: true });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
