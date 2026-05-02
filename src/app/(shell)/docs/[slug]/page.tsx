import { notFound } from "next/navigation";
import { Topbar } from "@/components/shell/topbar";
import { Panel } from "@/components/primitives/panel";
import { Breadcrumb } from "@/components/primitives/breadcrumb";
import { Markdown } from "@/components/primitives/markdown";
import { getDoc } from "@/lib/data/docs";

export const dynamic = "force-dynamic";

function formatDate(ms: number): string {
  return new Date(ms).toISOString().replace("T", " ").slice(0, 16);
}

export default async function DocDetailPage(
  props: PageProps<"/docs/[slug]">,
) {
  const { slug } = await props.params;
  const doc = await getDoc(slug);
  if (!doc) notFound();

  return (
    <>
      <Topbar
        title={doc.title}
        subtitle={`docs · ${formatDate(doc.mtime)} · ${(doc.size / 1024).toFixed(1)} KB`}
      />
      <div className="flex-1 space-y-4 overflow-auto p-6">
        <Breadcrumb
          items={[
            { label: "Docs", href: "/docs" },
            { label: doc.slug },
          ]}
        />

        <Panel title={doc.filename}>
          {doc.body.trim().length === 0 ? (
            <p className="font-pixel text-[10px] uppercase tracking-widest text-bone-100/50">
              — empty file —
            </p>
          ) : (
            <Markdown>{doc.body}</Markdown>
          )}
        </Panel>
      </div>
    </>
  );
}
