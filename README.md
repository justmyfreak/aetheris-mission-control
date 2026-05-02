# AETHERIS Mission Control

Visual command center for the OpenClaw crew. A localhost-first dashboard that
makes hidden agent intelligence transparent — Memory, Docs, Projects, and
Team — wired to live workspace files and the OpenClaw gateway. Cyber-industrial
HUD vibe; reads like a tactical ops screen, not a consumer app.

## Status

**Phase 1 — complete.** What's live:

- Four core screens served from real workspace data:
  - `/memory` — daily notes + curated `MEMORY.md`
  - `/docs` — workspace docs index + body
  - `/projects` — project briefs + status
  - `/team` — crew roster + per-member detail (`/team/[slug]`)
- `/overview` — party-status HUD: crew vitals grid, active mission card,
  live activity tail.
- Live gateway feed: WS adapter consumes broadcast frames, fans them onto
  an in-process `WorkspaceEvent` bus, and pushes them to clients via SSE.
- Per-session vitals: HP from a rolling 15-min error window, MP from
  `sessions.usage.timeseries` headroom.
- Hidden debug surface at `/sessions` (URL-only) — every gateway
  sessionKey the adapter has touched.

<!-- TODO: screenshot -->

## Requirements

- **Node.js** — the version this repo was built against. `next@16.2.4`,
  `react@19.2.4`. Anything Node 20+ should be fine; CI / build was last
  verified on Node 24.
- **OpenClaw running locally** — for the live gateway feed. Without it,
  the app still renders cleanly from workspace files; the activity tail
  and per-agent vitals just stay quiet.

## Quick start

```bash
npm install
npm run dev
```

App is served at `http://localhost:3033`.

## Environment variables

All optional. The adapter falls back to sane defaults; documented here so
you know how to override.

| Var | Default | What it does |
| --- | --- | --- |
| `AETHERIS_WORKSPACE` | `/root/.openclaw/workspace` | Root the file watcher and data loaders read from. |
| `AETHERIS_GATEWAY_URL` | `ws://127.0.0.1:18789/` (loopback) | Gateway WebSocket endpoint. |
| `AETHERIS_GATEWAY_TOKEN` | _(unset)_ | Shared-secret token for gateway auth. Falls back to `~/.openclaw/openclaw.json` (`gateway.auth.token` when `gateway.auth.mode === "token"`) when unset. |
| `AETHERIS_GATEWAY_PASSWORD` | _(unset)_ | Same as above for password mode. |

If both env vars and the openclaw.json fallback are absent, the adapter
attempts an unauthenticated loopback connect — which only succeeds when
the gateway is in dev/no-auth mode.

## Architecture

- **Next.js 16 App Router** — server components for everything that
  reads workspace files and gateway state; client components only where
  there's interactive state (live event log, vitals strip, sidebar
  status dots).
- **SSE event bus** — a single in-process `WorkspaceEvent` union fed by
  two sources:
  - `chokidar` workspace watcher for file events (memory/, docs/,
    projects/, crew/).
  - Gateway WS adapter for agent activity (tool calls, lifecycle frames,
    session.tool results).
  - `/api/events` streams the bus to clients as Server-Sent Events.
- **Server-rendered detail routes** — `/memory/[slug]`, `/docs/[slug]`,
  `/projects/[slug]`, `/team/[slug]` all render on the server, with
  client-side islands for live data only.
- **Per-session state** — split across two sibling stores:
  - `src/lib/events/agent-errors.ts` owns the rolling 15-min error
    window that drives HP.
  - `src/lib/events/session-activity.ts` owns the activity ringbuffer
    (recent tool calls, derived run state, sessionKey enumeration).
- **Design tokens + primitives** — gold double-frame `<Panel/>`,
  pixel/mono fonts via `next/font`, palette in `globals.css`. See
  `/dev/primitives` (dev-only — hidden in production).

## Known limitations

- **Subagent isolation** — only the principal session resolves to live
  HP/MP today. Subagents touching the gateway show up at `/sessions`
  but aren't rolled up into a crew member's vitals.
- **Client HP staleness** — long-lived `/team/[slug]` tabs derive HP
  from the initial server snapshot plus live error frames; if a tab
  sits open past the 15-min window without new errors, the displayed
  HP can lag a refresh.
- **File-watcher debounce ~250ms** — rapid-fire writes to a workspace
  file may collapse to a single event. Fine in practice; noted for
  consumers expecting every save.

## Related

- Project brief: `/root/.openclaw/workspace/projects/aetheris-mission-control.md`
- Crew personas: `/root/.openclaw/workspace/crew/`
- Repo conventions: `/root/.openclaw/workspace/crew/CONVENTIONS.md`,
  `./AGENTS.md`, `./CLAUDE.md`
