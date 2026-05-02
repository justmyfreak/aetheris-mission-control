import fs from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import { workspacePath } from "@/lib/workspace";

const SLUG_RE = /^[A-Za-z0-9_-]+$/;

/** See projects.ts — gray-matter YAML produces Date for bare ISO dates. */
function toIsoDate(v: unknown): string | undefined {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "string") return v;
  return undefined;
}

export type CrewStatus = "active" | "proposed" | "retired";

export interface CrewMember {
  slug: string;
  name: string;
  role: string;
  emoji?: string;
  status: CrewStatus | string;
  model?: string;
  promotedToAgent?: boolean;
  created?: string;
}

/**
 * List crew members from `<workspace>/crew/*.md`.
 *
 * Parses frontmatter only — mandate/style/boundaries body is for the
 * detail view (TODO step-3).
 */
export async function listCrew(): Promise<CrewMember[]> {
  const dir = workspacePath("crew");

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
        name: (data.name as string) ?? slug,
        role: (data.role as string) ?? "",
        emoji: data.emoji as string | undefined,
        status: (data.status as string) ?? "proposed",
        model: data.model as string | undefined,
        promotedToAgent: Boolean(data.promoted_to_agent),
        created: toIsoDate(data.created),
      } satisfies CrewMember;
    }),
  );

  // Active first, then proposed, then retired; alpha within each.
  const statusOrder: Record<string, number> = {
    active: 0,
    proposed: 1,
    retired: 2,
  };
  return entries.sort((a, b) => {
    const sa = statusOrder[a.status] ?? 99;
    const sb = statusOrder[b.status] ?? 99;
    if (sa !== sb) return sa - sb;
    return a.name.localeCompare(b.name);
  });
}

export interface CrewDocument extends CrewMember {
  body: string;
  mtime: number;
}

export async function getCrewMember(
  slug: string,
): Promise<CrewDocument | null> {
  if (!SLUG_RE.test(slug)) return null;
  const full = path.join(workspacePath("crew"), `${slug}.md`);
  try {
    const [raw, stat] = await Promise.all([
      fs.readFile(full, "utf8"),
      fs.stat(full),
    ]);
    const { data, content } = matter(raw);
    return {
      slug,
      name: (data.name as string) ?? slug,
      role: (data.role as string) ?? "",
      emoji: data.emoji as string | undefined,
      status: (data.status as string) ?? "proposed",
      model: data.model as string | undefined,
      promotedToAgent: Boolean(data.promoted_to_agent),
      created: toIsoDate(data.created),
      body: content,
      mtime: stat.mtimeMs,
    };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
}
