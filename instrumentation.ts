/**
 * Next.js instrumentation hook.
 *
 * `register()` runs once per server process before requests are served. We
 * use it to boot the OpenClaw gateway WS adapter so live agent activity
 * starts flowing into the bus the moment the server is up — not on the
 * first /api/events client connect.
 *
 * Edge runtime is skipped: the adapter relies on `ws` + node `fs` for
 * config resolution.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { startGatewayAdapter } = await import("./src/lib/events/gateway-adapter");
  startGatewayAdapter();
}
