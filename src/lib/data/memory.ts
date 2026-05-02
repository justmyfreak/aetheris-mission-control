import fs from "node:fs/promises";
import path from "node:path";
import { workspacePath } from "@/lib/workspace";

export interface MemoryEntry {
  /** Filename without extension, e.g. "2026-05-01" */
  slug: string;
  /** Full filename, e.g. "2026-05-01.md" */
  filename: string;
  /** Bytes on disk */
  size: number;
  /** Last modification timestamp (epoch ms) */
  mtime: number;
}

/**
 * List daily memory notes from `<workspace>/memory/`.
 *
 * Filters to `YYYY-MM-DD.md` files only (skips CONVENTIONS.md and friends).
 * Returns newest-first.
 *
 * TODO(step-3): parse frontmatter + first heading for preview text.
 * TODO(step-3): expose a `getMemoryEntry(slug)` reader for the detail view.
 */
export async function listMemoryEntries(): Promise<MemoryEntry[]> {
  const dir = workspacePath("memory");

  let names: string[];
  try {
    names = await fs.readdir(dir);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }

  const dailyRe = /^\d{4}-\d{2}-\d{2}\.md$/;
  const daily = names.filter((n) => dailyRe.test(n));

  const entries = await Promise.all(
    daily.map(async (filename) => {
      const stat = await fs.stat(path.join(dir, filename));
      return {
        slug: filename.replace(/\.md$/, ""),
        filename,
        size: stat.size,
        mtime: stat.mtimeMs,
      } satisfies MemoryEntry;
    }),
  );

  return entries.sort((a, b) => b.slug.localeCompare(a.slug));
}

export interface MemoryDocument {
  slug: string;
  filename: string;
  size: number;
  mtime: number;
  body: string;
}

/**
 * Read a single daily memory file. Returns `null` if the slug doesn't match
 * `YYYY-MM-DD` or the file is missing. Slug validation is strict — these are
 * filesystem paths.
 */
export async function getMemoryEntry(
  slug: string,
): Promise<MemoryDocument | null> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(slug)) return null;
  const filename = `${slug}.md`;
  const full = path.join(workspacePath("memory"), filename);
  try {
    const [body, stat] = await Promise.all([
      fs.readFile(full, "utf8"),
      fs.stat(full),
    ]);
    return { slug, filename, size: stat.size, mtime: stat.mtimeMs, body };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
}
