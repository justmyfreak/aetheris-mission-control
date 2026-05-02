import { notFound } from "next/navigation";
import { Topbar } from "@/components/shell/topbar";
import { Panel } from "@/components/primitives/panel";
import { Breadcrumb } from "@/components/primitives/breadcrumb";
import { Markdown } from "@/components/primitives/markdown";
import { StatusDot } from "@/components/primitives/status-dot";
import { StatBar } from "@/components/primitives/stat-bar";
import { LiveEventLog } from "@/components/primitives/live-event-log";
import { getCrewMember } from "@/lib/data/team";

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

export default async function CrewDetailPage(
  props: PageProps<"/team/[slug]">,
) {
  const { slug } = await props.params;
  const member = await getCrewMember(slug);
  if (!member) notFound();

  return (
    <>
      <Topbar
        title={`${member.emoji ?? "•"}  ${member.name}`}
        subtitle={`team · ${member.role}`}
      />
      <div className="flex-1 space-y-4 overflow-auto p-6">
        <Breadcrumb
          items={[
            { label: "Team", href: "/team" },
            { label: member.slug },
          ]}
        />

        <div className="grid gap-4 lg:grid-cols-3">
          <Panel
            title="Profile"
            variant={member.status === "active" ? "active" : "muted"}
          >
            <div className="space-y-3 font-mono text-[12px]">
              <div className="flex items-center justify-between gap-2">
                <StatusDot
                  status={crewStatusKind(member.status)}
                  label={member.status}
                />
                {member.promotedToAgent ? (
                  <span className="font-pixel text-[9px] uppercase tracking-widest text-cyan-400">
                    ◆ agent
                  </span>
                ) : (
                  <span className="font-pixel text-[9px] uppercase tracking-widest text-bone-100/40">
                    persona
                  </span>
                )}
              </div>

              {/* TODO(later): real HP/MP from crew workload metrics. */}
              <div className="space-y-1.5 pt-1">
                <StatBar variant="hp" label="HP" value={0} max={100} showNumeric={false} />
                <StatBar variant="mp" label="MP" value={0} max={100} showNumeric={false} />
              </div>

              {member.model ? (
                <div className="font-pixel pt-1 text-[9px] uppercase tracking-widest text-bone-100/40">
                  model: {member.model.split("/").pop()}
                </div>
              ) : null}
              {member.created ? (
                <div className="font-pixel text-[9px] uppercase tracking-widest text-bone-100/40">
                  created: {member.created}
                </div>
              ) : null}
            </div>
          </Panel>

          {/*
            Source markdown body. Filename-as-title to match the other detail
            routes; the body owns its own h2 structure (Mandate / Operating
            style / Boundaries / Tools) so we don't pin a single label on it.
            Empty body → still render the panel slot (it lives inside the
            two-column grid) so the Profile card on the left keeps its width.
          */}
          <Panel title={`${member.slug}.md`} className="lg:col-span-2">
            {member.body.trim().length === 0 ? (
              <p className="font-pixel text-[10px] uppercase tracking-widest text-bone-100/50">
                — no detail prose yet —
              </p>
            ) : (
              <Markdown>{member.body}</Markdown>
            )}
          </Panel>
        </div>

        <Panel title="Live · crew activity">
          <LiveEventLog area="crew" limit={30} />
        </Panel>
      </div>
    </>
  );
}
