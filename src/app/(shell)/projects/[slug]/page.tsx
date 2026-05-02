import { notFound } from "next/navigation";
import { Topbar } from "@/components/shell/topbar";
import { Panel } from "@/components/primitives/panel";
import { Breadcrumb } from "@/components/primitives/breadcrumb";
import { Markdown } from "@/components/primitives/markdown";
import { StatusDot } from "@/components/primitives/status-dot";
import { LiveEventLog } from "@/components/primitives/live-event-log";
import { getProject } from "@/lib/data/projects";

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

export default async function ProjectDetailPage(
  props: PageProps<"/projects/[slug]">,
) {
  const { slug } = await props.params;
  const project = await getProject(slug);
  if (!project) notFound();

  return (
    <>
      <Topbar
        title={project.title}
        subtitle={`projects · ${project.status}${project.priority ? ` · ${project.priority}` : ""}`}
      />
      <div className="flex-1 space-y-4 overflow-auto p-6">
        <Breadcrumb
          items={[
            { label: "Projects", href: "/projects" },
            { label: project.slug },
          ]}
        />

        <div className="grid gap-4 lg:grid-cols-3">
          <Panel
            title="Brief"
            variant={project.status === "active" ? "active" : "default"}
            className="lg:col-span-2"
          >
            <div className="space-y-3 font-mono text-[12px]">
              <div className="flex items-center justify-between gap-2">
                <StatusDot
                  status={statusKind(project.status)}
                  label={project.status}
                />
                {project.priority ? (
                  <span className="font-pixel text-[9px] uppercase tracking-widest text-flame-400">
                    {project.priority}
                  </span>
                ) : null}
              </div>

              {project.goal ? (
                <p className="text-bone-100/85">{project.goal}</p>
              ) : null}
              {project.metric ? (
                <p className="text-bone-100/65">
                  <span className="font-pixel text-[9px] uppercase tracking-widest text-flame-400/80">
                    Metric:{" "}
                  </span>
                  {project.metric}
                </p>
              ) : null}
            </div>
          </Panel>

          <Panel title="Specs" variant="muted">
            <dl className="font-mono text-[12px] space-y-2">
              {project.owner ? (
                <div className="flex justify-between gap-2">
                  <dt className="font-pixel text-[9px] uppercase tracking-widest text-bone-100/50">
                    owner
                  </dt>
                  <dd className="text-bone-100">{project.owner}</dd>
                </div>
              ) : null}
              {project.started ? (
                <div className="flex justify-between gap-2">
                  <dt className="font-pixel text-[9px] uppercase tracking-widest text-bone-100/50">
                    started
                  </dt>
                  <dd className="text-bone-100">{project.started}</dd>
                </div>
              ) : null}
              {project.target ? (
                <div className="flex justify-between gap-2">
                  <dt className="font-pixel text-[9px] uppercase tracking-widest text-bone-100/50">
                    target
                  </dt>
                  <dd className="text-bone-100">{project.target}</dd>
                </div>
              ) : null}
              {project.crew && project.crew.length > 0 ? (
                <div className="flex justify-between gap-2">
                  <dt className="font-pixel text-[9px] uppercase tracking-widest text-bone-100/50">
                    crew
                  </dt>
                  <dd className="text-bone-100">{project.crew.join(", ")}</dd>
                </div>
              ) : null}
              {project.tags && project.tags.length > 0 ? (
                <div className="flex justify-between gap-2">
                  <dt className="font-pixel text-[9px] uppercase tracking-widest text-bone-100/50">
                    tags
                  </dt>
                  <dd className="text-bone-100">{project.tags.join(", ")}</dd>
                </div>
              ) : null}
            </dl>
          </Panel>
        </div>

        {/*
          Source markdown body. Panel is titled with the source filename so it
          stays consistent with /memory/[slug] and /docs/[slug] — the body
          itself owns its own h2 structure (Why / Definition of done /
          Current focus / Log) and shouldn't be shoehorned under one of those
          labels. When the file is frontmatter-only, the panel is suppressed
          (Brief + Specs above already say everything there is to say).
        */}
        {project.body.trim().length > 0 ? (
          <Panel title={`${project.slug}.md`}>
            <Markdown>{project.body}</Markdown>
          </Panel>
        ) : null}

        <Panel title="Live · this project">
          <LiveEventLog area="projects" limit={30} />
        </Panel>
      </div>
    </>
  );
}
