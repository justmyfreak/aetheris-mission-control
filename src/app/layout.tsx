import type { Metadata } from "next";
import { JetBrains_Mono, Press_Start_2P } from "next/font/google";
import "./globals.css";

// next/font wires both families as CSS variables (`--font-mono-raw`,
// `--font-pixel-raw`) which globals.css composes into `--font-mono` and
// `--font-pixel` with `ui-monospace, monospace` appended. That trailing
// system-mono guarantees text remains legible if the Google Font fails
// to load, but we *also* pass an explicit `fallback` here so next/font
// emits a matching `@font-face` fallback declaration with adjusted
// metrics — this minimises CLS while the web font is fetched and
// gives a graceful degradation path on offline / blocked CDN.
// Per node_modules/next/dist/docs/01-app/03-api-reference/02-components/font.md.
const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono-raw",
  subsets: ["latin"],
  display: "swap",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
});

const pressStart2P = Press_Start_2P({
  variable: "--font-pixel-raw",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  fallback: ["ui-monospace", "monospace"],
});

export const metadata: Metadata = {
  title: "AETHERIS Mission Control",
  description: "Visual command center for the OpenClaw crew.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${jetbrainsMono.variable} ${pressStart2P.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-obsidian-900 text-bone-100">
        {children}
      </body>
    </html>
  );
}
