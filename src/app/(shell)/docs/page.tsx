import Link from "next/link";
import { Topbar } from "@/components/shell/topbar";
import { Panel } from "@/components/primitives/panel";
import { LiveEventLog } from "@/components/primitives/live-event-log";
import { listDocs } from "@/lib/data/docs";

export const dynamic = "force-dynamic";

export default async function DocsPage() {
  const docs = await listDocs();

  return (
    <>
      <Topbar
        title="Docs"
        subtitle={`${docs.length} ${docs.length === 1 ? "document" : "documents"} indexed`}
      />
      <div className="flex-1 space-y-4 overflow-auto p-6">
        <Panel title="Workspace docs">
          {docs.length === 0 ? (
            <p className="font-pixel text-[10px] uppercase tracking-widest text-bone-100/50">
              — none yet — drop markdown into{" "}
              <code className="font-mono">workspace/docs/</code>
            </p>
          ) : (
            <ul className="divide-y divide-gold-900/40 font-mono text-[12px]">
              {docs.map((d) => (
                <li key={d.slug}>
                  <Link
                    href={`/docs/${d.slug}`}
                    className="flex items-center justify-between gap-4 py-2 hover:bg-obsidian-900/40"
                  >
                    <span className="text-bone-100 hover:text-flame-400">
                      {d.slug}
                    </span>
                    <span className="font-pixel text-[9px] uppercase tracking-widest text-bone-100/50">
                      {(d.size / 1024).toFixed(1)} KB
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Docs · live">
          <LiveEventLog area="docs" limit={50} />
        </Panel>

        {/* TODO(step-3b): rendered markdown view with react-markdown + remark-gfm. */}
        {/* TODO(later): full-text search (fuse.js) + tag filter sidebar. */}
      </div>
    </>
  );
}
