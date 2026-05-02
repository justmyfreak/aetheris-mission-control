import fs from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import { workspacePath } from "@/lib/workspace";

const SLUG_RE = /^[A-Za-z0-9_-]+$/;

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

export interface DocDocument {
  slug: string;
  filename: string;
  size: number;
  mtime: number;
  title: string;
  body: string;
  frontmatter: Record<string, unknown>;
}

export async function getDoc(slug: string): Promise<DocDocument | null> {
  if (!SLUG_RE.test(slug)) return null;
  const filename = `${slug}.md`;
  const full = path.join(workspacePath("docs"), filename);
  try {
    const [raw, stat] = await Promise.all([
      fs.readFile(full, "utf8"),
      fs.stat(full),
    ]);
    const { data, content } = matter(raw);
    const title =
      typeof data.title === "string" && data.title.length > 0
        ? data.title
        : slug;
    return {
      slug,
      filename,
      size: stat.size,
      mtime: stat.mtimeMs,
      title,
      body: content,
      frontmatter: data,
    };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
}
