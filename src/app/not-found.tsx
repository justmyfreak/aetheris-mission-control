import Link from "next/link";
import { Panel } from "@/components/primitives/panel";

/**
 * Root 404 — rendered by Next.js when no route matches and also by any
 * `notFound()` call that doesn't have a closer `not-found.tsx`.
 *
 * HUD aesthetic: deep navy field, gold double-frame panel (reusing the
 * standard <Panel/> primitive), pixel headline in flame, mono body in
 * bone-100. Single CTA back to /overview, the actual landing screen.
 */
export const metadata = {
  title: "404 · LOST IN THE GRID — AETHERIS",
};

export default function NotFound() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-obsidian-900 px-6 py-12">
      <div className="w-full max-w-lg">
        <Panel title="STATUS · 404" variant="muted">
          <div className="space-y-5 px-1 py-2">
            <div className="font-pixel text-[14px] uppercase tracking-widest leading-relaxed text-flame-400">
              404 ·<br />
              Lost in the grid
            </div>
            <p className="font-mono text-[12px] leading-relaxed text-bone-100/75">
              The route you tried to reach isn&apos;t on the map. Either it
              never existed, it was retired, or your link is from a
              parallel timeline.
            </p>
            <div className="border-t border-gold-900/60 pt-4">
              <Link
                href="/overview"
                className="font-pixel inline-block border-2 border-gold-500 bg-obsidian-800 px-3 py-2 text-[9px] uppercase tracking-widest text-flame-400 transition hover:border-cyan-400 hover:text-cyan-400"
              >
                ▶ return to /overview
              </Link>
            </div>
          </div>
        </Panel>
        <p className="font-pixel mt-6 text-center text-[8px] uppercase tracking-widest text-bone-100/40">
          AETHERIS · Mission Control
        </p>
      </div>
    </main>
  );
}
