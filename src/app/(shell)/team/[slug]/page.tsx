import { notFound } from "next/navigation";
import { Topbar } from "@/components/shell/topbar";
import { Panel } from "@/components/primitives/panel";
import { Breadcrumb } from "@/components/primitives/breadcrumb";
import { Markdown } from "@/components/primitives/markdown";
import { StatusDot } from "@/components/primitives/status-dot";
import { LiveEventLog } from "@/components/primitives/live-event-log";
import { VitalsStrip } from "@/components/team/vitals-strip";
import { getCrewMember } from "@/lib/data/team";
import { liveSnapshotForCrew } from "@/lib/events/agent-stats";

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

  // Server-rendered initial vitals snapshot. Returns sessionKey: null for
  // crew that don't resolve to an agent session — VitalsStrip uses that
  // as the "no active session" signal.
  const snapshot = await liveSnapshotForCrew(member.slug);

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

        {/* Live vitals — full-width strip above the profile + body grid. */}
        <VitalsStrip snapshot={snapshot} />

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

        <Panel title={
          snapshot.sessionKey
            ? "Live · session activity"
            : "Live · crew activity"
        }>
          {snapshot.sessionKey ? (
            <LiveEventLog
              area={["agent", "session"]}
              sessionKey={snapshot.sessionKey}
              limit={30}
            />
          ) : (
            <LiveEventLog area="crew" limit={30} />
          )}
        </Panel>
      </div>
    </>
  );
}
