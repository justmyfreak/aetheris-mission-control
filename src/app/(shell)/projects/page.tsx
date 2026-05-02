import Link from "next/link";
import { Topbar } from "@/components/shell/topbar";
import { Panel } from "@/components/primitives/panel";
import { StatusDot } from "@/components/primitives/status-dot";
import { LiveEventLog } from "@/components/primitives/live-event-log";
import { listProjects } from "@/lib/data/projects";

export const dynamic = "force-dynamic";

function statusKind(s: string): "active" | "idle" | "error" | "proposed" {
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

export default async function ProjectsPage() {
  const projects = await listProjects();
  const active = projects.filter((p) => p.status === "active").length;

  return (
    <>
      <Topbar
        title="Projects"
        subtitle={`${active} active · ${projects.length} total`}
      />
      <div className="flex-1 space-y-4 overflow-auto p-6">
        {projects.length === 0 ? (
          <Panel title="Projects">
            <p className="font-pixel text-[10px] uppercase tracking-widest text-bone-100/50">
              — none yet —
            </p>
          </Panel>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {projects.map((p) => (
              <Link
                key={p.slug}
                href={`/projects/${p.slug}`}
                className="block transition-transform hover:-translate-y-[1px]"
              >
              <Panel
                title={p.title}
                variant={p.status === "active" ? "active" : "default"}
              >
                <div className="space-y-3 font-mono text-[12px]">
                  <div className="flex items-center justify-between gap-2">
                    <StatusDot status={statusKind(p.status)} label={p.status} />
                    {p.priority ? (
                      <span className="font-pixel text-[9px] uppercase tracking-widest text-flame-400">
                        {p.priority}
                      </span>
                    ) : null}
                  </div>

                  {p.goal ? (
                    <p className="text-bone-100/80">{p.goal}</p>
                  ) : null}

                  {p.metric ? (
                    <p className="text-bone-100/60">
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
            ))}
          </div>
        )}

        <Panel title="Projects · live">
          <LiveEventLog area="projects" limit={50} />
        </Panel>

        {/* TODO(step-3b): per-project detail view with log timeline + linked memory entries. */}
      </div>
    </>
  );
}
