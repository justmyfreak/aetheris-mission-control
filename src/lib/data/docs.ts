import fs from "node:fs/promises";
import path from "node:path";
import { workspacePath } from "@/lib/workspace";

export interface DocEntry {
  slug: string;
  filename: string;
  size: number;
  mtime: number;
}

/**
 * List documents from `<workspace>/docs/`.
 *
 * TODO(step-3): support nested folders + frontmatter title/tags extraction.
 */
export async function listDocs(): Promise<DocEntry[]> {
  const dir = workspacePath("docs");

  let names: string[];
  try {
    names = await fs.readdir(dir);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }

  const md = names.filter(
    (n) => n.endsWith(".md") && n !== "CONVENTIONS.md",
  );

  const entries = await Promise.all(
    md.map(async (filename) => {
      const stat = await fs.stat(path.join(dir, filename));
      return {
        slug: filename.replace(/\.md$/, ""),
        filename,
        size: stat.size,
        mtime: stat.mtimeMs,
      } satisfies DocEntry;
    }),
  );

  return entries.sort((a, b) => a.slug.localeCompare(b.slug));
}
