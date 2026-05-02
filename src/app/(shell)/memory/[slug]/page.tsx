import { notFound } from "next/navigation";
import { Topbar } from "@/components/shell/topbar";
import { Panel } from "@/components/primitives/panel";
import { Breadcrumb } from "@/components/primitives/breadcrumb";
import { Markdown } from "@/components/primitives/markdown";
import { LiveEventLog } from "@/components/primitives/live-event-log";
import { getMemoryEntry } from "@/lib/data/memory";

export const dynamic = "force-dynamic";

function formatDate(ms: number): string {
  return new Date(ms).toISOString().replace("T", " ").slice(0, 16);
}

export default async function MemoryDetailPage(
  props: PageProps<"/memory/[slug]">,
) {
  const { slug } = await props.params;
  const entry = await getMemoryEntry(slug);
  if (!entry) notFound();

  return (
    <>
      <Topbar
        title={entry.slug}
        subtitle={`memory · ${formatDate(entry.mtime)} · ${(entry.size / 1024).toFixed(1)} KB`}
      />
      <div className="flex-1 space-y-4 overflow-auto p-6">
        <Breadcrumb
          items={[
            { label: "Memory", href: "/memory" },
            { label: entry.slug },
          ]}
        />

        <Panel title={entry.filename}>
          {entry.body.trim().length === 0 ? (
            <p className="font-pixel text-[10px] uppercase tracking-widest text-bone-100/50">
              — empty file —
            </p>
          ) : (
            <Markdown>{entry.body}</Markdown>
          )}
        </Panel>

        <Panel title="Live · this entry">
          <LiveEventLog area="memory" limit={30} />
        </Panel>
      </div>
    </>
  );
}
