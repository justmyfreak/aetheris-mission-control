import fs from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import { workspacePath } from "@/lib/workspace";

const SLUG_RE = /^[A-Za-z0-9_-]+$/;

/**
 * gray-matter’s YAML loader parses bare ISO dates (e.g. `started: 2026-05-01`)
 * as `Date` objects — which JSON-serialize fine but explode when rendered
 * directly as React children. Coerce here, once, at the boundary.
 */
function toIsoDate(v: unknown): string | undefined {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "string") return v;
  return undefined;
}

export type ProjectStatus = "active" | "paused" | "done" | "archived";
export type ProjectPriority = "P0" | "P1" | "P2" | "P3";

export interface ProjectEntry {
  slug: string;
  title: string;
  status: ProjectStatus | string;
  priority?: ProjectPriority | string;
  owner?: string;
  crew?: string[];
  goal?: string;
  metric?: string;
  started?: string;
  target?: string;
  tags?: string[];
}

/**
 * List projects from `<workspace>/projects/*.md`.
 *
 * Parses frontmatter only; body content is loaded by the detail view (TODO).
 */
export async function listProjects(): Promise<ProjectEntry[]> {
  const dir = workspacePath("projects");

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
      const slug = filename.replace(/\.md$/, "");
      const raw = await fs.readFile(path.join(dir, filename), "utf8");
      const { data } = matter(raw);
      return {
        slug,
        title: (data.title as string) ?? slug,
        status: (data.status as string) ?? "unknown",
        priority: data.priority as string | undefined,
        owner: data.owner as string | undefined,
        crew: data.crew as string[] | undefined,
        goal: data.goal as string | undefined,
        metric: data.metric as string | undefined,
        started: toIsoDate(data.started),
        target: toIsoDate(data.target),
        tags: data.tags as string[] | undefined,
      } satisfies ProjectEntry;
    }),
  );

  // Active first, then by priority asc, then by title.
  const statusOrder: Record<string, number> = {
    active: 0,
    paused: 1,
    done: 2,
    archived: 3,
  };
  return entries.sort((a, b) => {
    const sa = statusOrder[a.status] ?? 99;
    const sb = statusOrder[b.status] ?? 99;
    if (sa !== sb) return sa - sb;
    const pa = a.priority ?? "P9";
    const pb = b.priority ?? "P9";
    if (pa !== pb) return pa.localeCompare(pb);
    return a.title.localeCompare(b.title);
  });
}

export interface ProjectDocument extends ProjectEntry {
  body: string;
  mtime: number;
}

export async function getProject(
  slug: string,
): Promise<ProjectDocument | null> {
  if (!SLUG_RE.test(slug)) return null;
  const full = path.join(workspacePath("projects"), `${slug}.md`);
  try {
    const [raw, stat] = await Promise.all([
      fs.readFile(full, "utf8"),
      fs.stat(full),
    ]);
    const { data, content } = matter(raw);
    return {
      slug,
      title: (data.title as string) ?? slug,
      status: (data.status as string) ?? "unknown",
      priority: data.priority as string | undefined,
      owner: data.owner as string | undefined,
      crew: data.crew as string[] | undefined,
      goal: data.goal as string | undefined,
      metric: data.metric as string | undefined,
      started: toIsoDate(data.started),
      target: toIsoDate(data.target),
      tags: data.tags as string[] | undefined,
      body: content,
      mtime: stat.mtimeMs,
    };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
}
