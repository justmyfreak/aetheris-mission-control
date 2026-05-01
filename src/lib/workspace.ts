import path from "node:path";

/**
 * Absolute path to the OpenClaw workspace this Mission Control instance reads.
 *
 * Override via `AETHERIS_WORKSPACE` env var. Defaults to the conventional
 * `/root/.openclaw/workspace` location used in dev.
 *
 * Mission Control is read-mostly: writes (if any) must go through dedicated,
 * audited route handlers — never through ad-hoc `fs.writeFile` calls scattered
 * across pages.
 */
export const WORKSPACE_ROOT: string =
  process.env.AETHERIS_WORKSPACE ?? "/root/.openclaw/workspace";

export function workspacePath(...segments: string[]): string {
  // turbopackIgnore: WORKSPACE_ROOT is an absolute, env-derived path read at
  // runtime — not a project-relative import. Suppresses NFT over-tracing.
  return path.join(/* turbopackIgnore: true */ WORKSPACE_ROOT, ...segments);
}
