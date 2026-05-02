import Link from "next/link";
import { Topbar } from "@/components/shell/topbar";
import { Panel } from "@/components/primitives/panel";
import { StatusDot } from "@/components/primitives/status-dot";
import { StatBar } from "@/components/primitives/stat-bar";
import { LiveEventLog } from "@/components/primitives/live-event-log";
import { listCrew } from "@/lib/data/team";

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

export default async function TeamPage() {
  const crew = await listCrew();
  const active = crew.filter((c) => c.status === "active").length;

  return (
    <>
      <Topbar
        title="Team"
        subtitle={`${active} active · ${crew.length} on roster`}
      />
      <div className="flex-1 space-y-4 overflow-auto p-6">
        {crew.length === 0 ? (
          <Panel title="Crew">
            <p className="font-pixel text-[10px] uppercase tracking-widest text-bone-100/50">
              — empty roster —
            </p>
          </Panel>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {crew.map((c) => (
              <Link
                key={c.slug}
                href={`/team/${c.slug}`}
                className="block transition-transform hover:-translate-y-[1px]"
              >
              <Panel
                title={`${c.emoji ?? "•"}  ${c.name}`}
                variant={c.status === "active" ? "active" : "muted"}
              >
                <div className="space-y-3 font-mono text-[12px]">
                  <div className="flex items-center justify-between gap-2">
                    <StatusDot
                      status={crewStatusKind(c.status)}
                      label={c.status}
                    />
                    {c.promotedToAgent ? (
                      <span className="font-pixel text-[9px] uppercase tracking-widest text-cyan-400">
                        ◆ agent
                      </span>
                    ) : (
                      <span className="font-pixel text-[9px] uppercase tracking-widest text-bone-100/40">
                        persona
                      </span>
                    )}
                  </div>

                  <p className="text-bone-100/80">{c.role}</p>

                  {/* TODO(step-3): real HP/MP/MAG sourced from crew workload metrics.
                      Placeholder bars are static structure only — value=0 reads as
                      "no data" not as "fake data". */}
                  <div className="space-y-1.5 pt-1">
                    <StatBar variant="hp" label="HP" value={0} max={100} showNumeric={false} />
                    <StatBar variant="mp" label="MP" value={0} max={100} showNumeric={false} />
                  </div>

                  {c.model ? (
                    <div className="font-pixel pt-1 text-[9px] uppercase tracking-widest text-bone-100/40">
                      model: {c.model.split("/").pop()}
                    </div>
                  ) : null}
                </div>
              </Panel>
              </Link>
            ))}
          </div>
        )}

        <Panel title="Crew · live">
          <LiveEventLog area="crew" limit={50} />
        </Panel>

        {/* TODO(step-3b): per-crew detail view with mandate/style/boundaries body. */}
        {/* TODO(later): live activity (last action, current task) once promoted to agents. */}
      </div>
    </>
  );
}
