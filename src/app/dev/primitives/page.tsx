"use client";

import * as React from "react";
import { Panel } from "@/components/primitives/panel";
import { StatBar } from "@/components/primitives/stat-bar";
import { NavItem } from "@/components/primitives/nav-item";
import { StatusDot } from "@/components/primitives/status-dot";
import { EventLog, type LogEvent } from "@/components/primitives/event-log";
import { Markdown } from "@/components/primitives/markdown";
import { Breadcrumb } from "@/components/primitives/breadcrumb";

const seedEvents: LogEvent[] = [
  {
    id: "1",
    timestamp: Date.now() - 1000 * 60 * 4,
    text: "Hector booted main session.",
    kind: "info",
  },
  {
    id: "2",
    timestamp: Date.now() - 1000 * 60 * 3,
    text: "Tesla scaffolded aetheris-mission-control repo.",
    kind: "ok",
  },
  {
    id: "3",
    timestamp: Date.now() - 1000 * 60 * 2,
    text: "Memory file lock contention detected.",
    kind: "warn",
  },
  {
    id: "4",
    timestamp: Date.now() - 1000 * 60,
    text: "Dev primitives showcase page rendered.",
    kind: "ok",
  },
];

export default function PrimitivesShowcasePage() {
  const [events, setEvents] = React.useState<LogEvent[]>(seedEvents);

  const pushEvent = () => {
    const kinds: LogEvent["kind"][] = ["info", "ok", "warn"];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    setEvents((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        timestamp: Date.now(),
        text: `Synthetic ${kind} event #${prev.length + 1}.`,
        kind,
      },
    ]);
  };

  return (
    <main className="mx-auto max-w-5xl space-y-8 p-8">
      <header>
        <h1 className="font-pixel text-[14px] uppercase tracking-widest text-flame-400">
          AETHERIS · Primitives Showcase
        </h1>
        <p className="mt-2 font-mono text-[12px] text-bone-100/70">
          Manual visual check for Step 1 components. No real data.
        </p>
      </header>

      {/* Panel variants */}
      <section className="space-y-3">
        <h2 className="font-pixel text-[11px] uppercase tracking-widest text-flame-400">
          &lt;Panel&gt;
        </h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <Panel title="Default">
            <p className="font-mono text-[12px] text-bone-100/80">
              Plain panel with title bar.
            </p>
          </Panel>
          <Panel title="Active" variant="active">
            <p className="font-mono text-[12px] text-bone-100/80">
              Cyan glow — currently selected.
            </p>
          </Panel>
          <Panel title="Muted" variant="muted">
            <p className="font-mono text-[12px] text-bone-100/60">
              Desaturated, secondary content.
            </p>
          </Panel>
        </div>
        <Panel>
          <p className="font-mono text-[12px] text-bone-100/80">
            Untitled panel — body only.
          </p>
        </Panel>
      </section>

      {/* StatBar */}
      <section className="space-y-3">
        <h2 className="font-pixel text-[11px] uppercase tracking-widest text-flame-400">
          &lt;StatBar&gt;
        </h2>
        <Panel title="Party stats">
          <div className="space-y-3">
            <StatBar variant="hp" label="HP" value={742} max={1000} />
            <StatBar variant="mp" label="MP" value={120} max={300} />
            <StatBar variant="magic" label="MAG" value={88} max={100} />
            <StatBar variant="hp" label="HP" value={12} max={1000} />
            <StatBar
              variant="mp"
              label="MP"
              value={300}
              max={300}
              showNumeric={false}
            />
          </div>
        </Panel>
      </section>

      {/* NavItem */}
      <section className="space-y-3">
        <h2 className="font-pixel text-[11px] uppercase tracking-widest text-flame-400">
          &lt;NavItem&gt;
        </h2>
        <Panel title="Main menu">
          <nav className="flex flex-col">
            <NavItem label="Memory" href="#memory" active />
            <NavItem label="Docs" href="#docs" />
            <NavItem label="Projects" href="#projects" />
            <NavItem label="Team" href="#team" />
            <NavItem label="Settings" href="#settings" />
          </nav>
        </Panel>
      </section>

      {/* StatusDot */}
      <section className="space-y-3">
        <h2 className="font-pixel text-[11px] uppercase tracking-widest text-flame-400">
          &lt;StatusDot&gt;
        </h2>
        <Panel title="Crew status">
          <div className="flex flex-wrap gap-6">
            <StatusDot status="active" label="active" />
            <StatusDot status="idle" label="idle" />
            <StatusDot status="error" label="error" />
            <StatusDot status="proposed" label="proposed" />
            <StatusDot status="active" />
            <StatusDot status="idle" />
            <StatusDot status="error" />
            <StatusDot status="proposed" />
          </div>
        </Panel>
      </section>

      {/* EventLog */}
      <section className="space-y-3">
        <h2 className="font-pixel text-[11px] uppercase tracking-widest text-flame-400">
          &lt;EventLog&gt;
        </h2>
        <EventLog events={events} maxVisible={50} />
        <button
          type="button"
          onClick={pushEvent}
          className="font-pixel border-2 border-gold-500 bg-obsidian-800 px-3 py-2 text-[9px] uppercase tracking-widest text-flame-400 transition hover:border-cyan-400 hover:text-cyan-400"
        >
          ▶ Push event
        </button>
      </section>

      {/* Breadcrumb */}
      <section className="space-y-3">
        <h2 className="font-pixel text-[11px] uppercase tracking-widest text-flame-400">
          &lt;Breadcrumb&gt;
        </h2>
        <Panel title="Detail-route header rail">
          <div className="space-y-3">
            <Breadcrumb
              items={[
                { label: "Memory", href: "#memory" },
                { label: "2026-05-02" },
              ]}
            />
            <Breadcrumb
              items={[
                { label: "Projects", href: "#projects" },
                { label: "Aetheris Mission Control", href: "#projects/aetheris" },
                { label: "Step 4 · gateway adapter" },
              ]}
            />
            <Breadcrumb items={[{ label: "Overview" }]} />
          </div>
        </Panel>
      </section>

      {/* Markdown */}
      <section className="space-y-3">
        <h2 className="font-pixel text-[11px] uppercase tracking-widest text-flame-400">
          &lt;Markdown&gt;
        </h2>
        <Panel title="Themed markdown renderer">
          <Markdown>
            {`# Mission status

This is **the themed markdown renderer**. It backs the crew
mandate body, project briefs, and any free-form workspace prose.

## Lists

- Headings get the flame uppercase treatment.
- Inline \`code\` lights up indigo.
- Links are [cyan and underlined](#).

## Code

\`\`\`ts
function stat(): "ok" | "down" {
  return gatewayConnected() ? "ok" : "down";
}
\`\`\`

## Tables

| Field | Meaning |
| ----- | ------- |
| HP    | recent error rate (100 = clean) |
| MP    | remaining context window % |

> Quote blocks pick up the gold accent and a subtle inset rule.
`}
          </Markdown>
        </Panel>
      </section>
    </main>
  );
}
