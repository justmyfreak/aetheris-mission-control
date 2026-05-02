import "server-only";
import path from "node:path";
import chokidar from "chokidar";
import { WORKSPACE_ROOT } from "@/lib/workspace";
import { publishEvent, watcherFlag } from "./bus";
import type { WorkspaceEventAction, WorkspaceEventArea } from "./types";

/**
 * Workspace file watcher. Phase 1 source-of-truth for live activity.
 *
 * Watches the four surfaces we render: `memory/`, `docs/`, `projects/`,
 * `crew/`. Each fs change → one `WorkspaceEvent` on the bus.
 *
 * Started lazily on the first SSE connection (see `/api/events/route.ts`)
 * and reused for the lifetime of the Node process via the global flag in
 * `bus.ts`. We don't tear it down — Next.js owns the process lifecycle.
 */

const WATCHED_DIRS: { area: WorkspaceEventArea; sub: string }[] = [
  { area: "memory", sub: "memory" },
  { area: "docs", sub: "docs" },
  { area: "projects", sub: "projects" },
  { area: "crew", sub: "crew" },
];

function areaForPath(rel: string): WorkspaceEventArea | null {
  const top = rel.split(path.sep)[0];
  switch (top) {
    case "memory":
      return "memory";
    case "docs":
      return "docs";
    case "projects":
      return "projects";
    case "crew":
      return "crew";
    default:
      return null;
  }
}

function slugFor(rel: string): string | undefined {
  const base = path.basename(rel);
  if (!base.endsWith(".md")) return undefined;
  return base.replace(/\.md$/, "");
}

function describe(
  area: WorkspaceEventArea,
  action: WorkspaceEventAction,
  rel: string,
): string {
  const verb =
    action === "add"
      ? "created"
      : action === "change"
        ? "updated"
        : action === "unlink"
          ? "deleted"
          : "noted";
  return `${area}/${path.basename(rel)} ${verb}`;
}

export function ensureWatcher(): void {
  const flag = watcherFlag();
  if (flag.started) return;
  flag.mark();

  // turbopackIgnore: WORKSPACE_ROOT is an absolute, env-derived runtime path,
  // not a project-relative import. Suppresses NFT over-tracing.
  const watchTargets = WATCHED_DIRS.map((d) =>
    path.join(/* turbopackIgnore: true */ WORKSPACE_ROOT, d.sub),
  );

  const watcher = chokidar.watch(watchTargets, {
    ignoreInitial: true,
    persistent: true,
    awaitWriteFinish: { stabilityThreshold: 250, pollInterval: 50 },
    // Only markdown is meaningful surface-level activity for now.
    ignored: (p: string, stats?: { isFile: () => boolean }) => {
      if (!stats || !stats.isFile()) return false;
      return !p.endsWith(".md");
    },
  });

  const onFsEvent =
    (action: WorkspaceEventAction) =>
    (full: string): void => {
      const rel = path.relative(WORKSPACE_ROOT, full);
      const area = areaForPath(rel);
      if (!area) return;
      publishEvent({
        area,
        action,
        path: rel,
        slug: slugFor(rel),
        text: describe(area, action, rel),
      });
    };

  watcher.on("add", onFsEvent("add"));
  watcher.on("change", onFsEvent("change"));
  watcher.on("unlink", onFsEvent("unlink"));

  watcher.on("ready", () => {
    publishEvent({
      area: "system",
      action: "info",
      path: "",
      text: "watcher: ready · " + WATCHED_DIRS.map((d) => d.sub).join(", "),
    });
  });

  watcher.on("error", (err: unknown) => {
    publishEvent({
      area: "system",
      action: "info",
      path: "",
      text: `watcher: error · ${err instanceof Error ? err.message : String(err)}`,
    });
  });
}
