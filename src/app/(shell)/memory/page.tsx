import Link from "next/link";
import { Topbar } from "@/components/shell/topbar";
import { Panel } from "@/components/primitives/panel";
import { LiveEventLog } from "@/components/primitives/live-event-log";
import { listMemoryEntries } from "@/lib/data/memory";

export const dynamic = "force-dynamic";

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(ms: number): string {
  return new Date(ms).toISOString().replace("T", " ").slice(0, 16);
}

export default async function MemoryPage() {
  const entries = await listMemoryEntries();

  return (
    <>
      <Topbar
        title="Memory"
        subtitle={`${entries.length} daily ${entries.length === 1 ? "entry" : "entries"} on record`}
      />
      <div className="flex-1 space-y-4 overflow-auto p-6">
        <Panel title="Daily log">
          {entries.length === 0 ? (
            <p className="font-pixel text-[10px] uppercase tracking-widest text-bone-100/50">
              — empty —
            </p>
          ) : (
            <ul className="divide-y divide-gold-900/40 font-mono text-[12px]">
              {entries.map((e) => (
                <li key={e.slug}>
                  <Link
                    href={`/memory/${e.slug}`}
                    className="flex items-center justify-between gap-4 py-2 hover:bg-obsidian-900/40"
                  >
                    <span className="text-bone-100 hover:text-flame-400">
                      {e.slug}
                    </span>
                    <span className="font-pixel text-[9px] uppercase tracking-widest text-bone-100/50">
                      {formatBytes(e.size)} · {formatDate(e.mtime)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Memory · live">
          <LiveEventLog area="memory" limit={50} />
        </Panel>

        {/* TODO(step-3b): selected-entry pane with rendered markdown + frontmatter. */}
      </div>
    </>
  );
}
