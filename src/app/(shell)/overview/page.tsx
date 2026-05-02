import Link from "next/link";
import { Topbar } from "@/components/shell/topbar";
import { Panel } from "@/components/primitives/panel";
import { StatusDot } from "@/components/primitives/status-dot";
import { StatBar } from "@/components/primitives/stat-bar";
import { LiveEventLog } from "@/components/primitives/live-event-log";
import { listCrew, type CrewMember } from "@/lib/data/team";
import { listProjects, type ProjectEntry } from "@/lib/data/projects";
import { statsForAll, type AgentStats } from "@/lib/events/agent-stats";

export const dynamic = "force-dynamic";

function crewStatusKind(
  s: string,
): "active" | "idle" | "error" | "proposed" {
  switch (s) {
    case "active":
      return "active";
    case "proposed":
      return "proposed";
    case "retired":
      return "idle";
    default:
      return "proposed";
  }
}

function projectStatusKind(
  s: string,
): "active" | "idle" | "error" | "proposed" {
  switch (s) {
    case "active":
      return "active";
    case "paused":
      return "idle";
    case "archived":
      return "proposed";
    case "done":
      return "idle";
    default:
      return "proposed";
  }
}

function CrewCard({ c, stats }: { c: CrewMember; stats?: AgentStats }) {
  const hpVal = stats?.hp ?? 0;
  const mpVal = stats?.mp ?? 0;
  const hpTitle =
    stats?.hp != null && stats.hpErrors != null && stats.hpWindowMs
      ? `HP · ${stats.hpErrors} error${stats.hpErrors === 1 ? "" : "s"} in last ${Math.round(stats.hpWindowMs / 60_000)}m`
      : undefined;
  return (
    <Link
      href={`/team/${c.slug}`}
      className="block transition-transform hover:-translate-y-[1px]"
    >
      <Panel
        title={`${c.emoji ?? "•"}  ${c.name}`}
        variant={c.status === "active" ? "active" : "muted"}
      >
        <div className="space-y-2 font-mono text-[11.5px]">
          <div className="flex items-center justify-between gap-2">
            <StatusDot status={crewStatusKind(c.status)} label={c.status} />
            {c.promotedToAgent ? (
              <span className="font-pixel text-[8px] uppercase tracking-widest text-cyan-400">
                ◆ agent
              </span>
            ) : null}
          </div>
          <p className="truncate text-bone-100/75">{c.role}</p>
          {/* HP = recent error rate, MP = context-window headroom %. Real
              data when the crew member is backed by a resolvable agent
              session; otherwise both fall back to 0 (no data). */}
          <div className="space-y-1 pt-0.5">
            <StatBar
              variant="hp"
              label="HP"
              value={hpVal}
              max={100}
              showNumeric={false}
              title={hpTitle}
            />
            <StatBar variant="mp" label="MP" value={mpVal} max={100} showNumeric={false} />
          </div>
        </div>
      </Panel>
    </Link>
  );
}

function ActiveProjectPanel({ p }: { p: ProjectEntry }) {
  return (
    <Link
      href={`/projects/${p.slug}`}
      className="block transition-transform hover:-translate-y-[1px]"
    >
      <Panel title={p.title} variant="active">
        <div className="space-y-3 font-mono text-[12px]">
          <div className="flex items-center justify-between gap-2">
            <StatusDot
              status={projectStatusKind(p.status)}
              label={p.status}
            />
            {p.priority ? (
              <span className="font-pixel text-[9px] uppercase tracking-widest text-flame-400">
                {p.priority}
              </span>
            ) : null}
          </div>
          {p.goal ? <p className="text-bone-100/85">{p.goal}</p> : null}
          {p.metric ? (
            <p className="text-bone-100/65">
              <span className="font-pixel text-[9px] uppercase tracking-widest text-flame-400/80">
                Metric:{" "}
              </span>
              {p.metric}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-x-4 gap-y-1 font-pixel text-[9px] uppercase tracking-widest text-bone-100/50">
            {p.owner ? <span>owner: {p.owner}</span> : null}
            {p.target ? <span>target: {p.target}</span> : null}
            {p.crew && p.crew.length > 0 ? (
              <span>crew: {p.crew.join(", ")}</span>
            ) : null}
          </div>
        </div>
      </Panel>
    </Link>
  );
}

export default async function OverviewPage() {
  const [crew, projects] = await Promise.all([listCrew(), listProjects()]);
  const stats = await statsForAll(crew.map((c) => c.slug));
  const activeCrew = crew.filter((c) => c.status === "active");
  const activeProjects = projects.filter((p) => p.status === "active");
  const headline = activeProjects[0];

  return (
    <>
      <Topbar
        title="Overview"
        subtitle={`${activeCrew.length}/${crew.length} crew active · ${activeProjects.length} projects in flight`}
      />
      <div className="flex-1 space-y-4 overflow-auto p-6">
        {/* Party-status grid */}
        <section>
          <div className="font-pixel mb-2 text-[10px] uppercase tracking-widest text-flame-400/80">
            Party
          </div>
          {crew.length === 0 ? (
            <Panel>
              <p className="font-pixel text-[10px] uppercase tracking-widest text-bone-100/50">
                — no crew on roster —
              </p>
            </Panel>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {crew.map((c) => (
                <CrewCard key={c.slug} c={c} stats={stats[c.slug]} />
              ))}
            </div>
          )}
        </section>

        {/* Active project + recent events */}
        <section className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <div className="font-pixel mb-2 text-[10px] uppercase tracking-widest text-flame-400/80">
              Active mission
            </div>
            {headline ? (
              <ActiveProjectPanel p={headline} />
            ) : (
              <Panel title="No active mission" variant="muted">
                <p className="font-pixel text-[10px] uppercase tracking-widest text-bone-100/50">
                  — pick a project to set active —
                </p>
              </Panel>
            )}

            {activeProjects.length > 1 ? (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {activeProjects.slice(1, 5).map((p) => (
                  <Link
                    key={p.slug}
                    href={`/projects/${p.slug}`}
                    className="block"
                  >
                    <Panel variant="muted">
                      <div className="flex items-center justify-between gap-2 font-mono text-[12px]">
                        <span className="truncate text-bone-100">
                          {p.title}
                        </span>
                        <span className="font-pixel shrink-0 text-[9px] uppercase tracking-widest text-bone-100/50">
                          {p.priority ?? p.status}
                        </span>
                      </div>
                    </Panel>
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          <div>
            <div className="font-pixel mb-2 text-[10px] uppercase tracking-widest text-flame-400/80">
              Activity tail
            </div>
            <Panel>
              <LiveEventLog limit={12} />
            </Panel>
          </div>
        </section>
      </div>
    </>
  );
}
