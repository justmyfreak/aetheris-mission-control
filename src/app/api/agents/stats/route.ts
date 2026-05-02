import { listCrew } from "@/lib/data/team";
import { statsForAll } from "@/lib/events/agent-stats";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Per-crew runtime stats (HP/MP) for the team and overview cards.
 *
 * Returns 0/null bars when the gateway isn't reachable or the crew member
 * isn't backed by a real agent session yet.
 */
export async function GET() {
  const crew = await listCrew();
  const slugs = crew.map((c) => c.slug);
  const stats = await statsForAll(slugs);
  return Response.json({ stats });
}
