import * as React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";

export interface MarkdownProps {
  children: string;
  className?: string;
}

/**
 * <Markdown> — themed react-markdown renderer.
 *
 * Sticks to the HUD palette: mono body, indigo panels, gold rules, flame
 * accents on headings, cyan links. No prose plugin; we want hard control.
 */
export function Markdown({ children, className }: MarkdownProps) {
  return (
    <div
      className={cn(
        "font-mono text-[12.5px] leading-relaxed text-bone-100",
        className,
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children: c }) => (
            <h1 className="font-pixel mb-3 mt-5 text-[14px] uppercase tracking-widest text-flame-400 first:mt-0">
              {c}
            </h1>
          ),
          h2: ({ children: c }) => (
            <h2 className="font-pixel mb-2 mt-5 text-[12px] uppercase tracking-widest text-flame-400 first:mt-0">
              {c}
            </h2>
          ),
          h3: ({ children: c }) => (
            <h3 className="font-pixel mb-2 mt-4 text-[10px] uppercase tracking-widest text-flame-400/90 first:mt-0">
              {c}
            </h3>
          ),
          p: ({ children: c }) => (
            <p className="my-2 text-bone-100/85">{c}</p>
          ),
          a: ({ children: c, href }) => (
            <a
              href={href}
              className="text-cyan-400 underline decoration-cyan-400/50 underline-offset-2 hover:decoration-cyan-400"
            >
              {c}
            </a>
          ),
          ul: ({ children: c }) => (
            <ul className="my-2 ml-5 list-disc space-y-1 marker:text-gold-500/70">
              {c}
            </ul>
          ),
          ol: ({ children: c }) => (
            <ol className="my-2 ml-5 list-decimal space-y-1 marker:text-gold-500/70">
              {c}
            </ol>
          ),
          li: ({ children: c }) => (
            <li className="text-bone-100/85">{c}</li>
          ),
          hr: () => <hr className="my-4 border-gold-900/60" />,
          blockquote: ({ children: c }) => (
            <blockquote className="my-3 border-l-2 border-gold-500/60 pl-3 text-bone-100/70 italic">
              {c}
            </blockquote>
          ),
          code: ({ children: c, className: cls }) => {
            const isBlock = (cls ?? "").includes("language-");
            if (isBlock) {
              return (
                <code className="font-mono text-[12px] text-cyan-400">
                  {c}
                </code>
              );
            }
            return (
              <code className="font-mono rounded-[2px] bg-obsidian-900 px-1 py-[1px] text-[12px] text-cyan-400">
                {c}
              </code>
            );
          },
          pre: ({ children: c }) => (
            <pre className="my-3 overflow-x-auto border border-gold-900/60 bg-obsidian-900 p-3 text-[12px]">
              {c}
            </pre>
          ),
          table: ({ children: c }) => (
            <div className="my-3 overflow-x-auto">
              <table className="w-full border-collapse text-left text-[12px]">
                {c}
              </table>
            </div>
          ),
          th: ({ children: c }) => (
            <th className="font-pixel border-b border-gold-900 px-2 py-1 text-[9px] uppercase tracking-widest text-flame-400">
              {c}
            </th>
          ),
          td: ({ children: c }) => (
            <td className="border-b border-gold-900/40 px-2 py-1 text-bone-100/85">
              {c}
            </td>
          ),
          strong: ({ children: c }) => (
            <strong className="text-bone-100">{c}</strong>
          ),
          em: ({ children: c }) => (
            <em className="text-bone-100/80">{c}</em>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
