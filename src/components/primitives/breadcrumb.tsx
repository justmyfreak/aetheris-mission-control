import * as React from "react";
import Link from "next/link";

export interface BreadcrumbProps {
  items: { label: string; href?: string }[];
}

/**
 * <Breadcrumb> — pixel-font rail for detail-route headers. Last item is
 * non-linkable. Separator is a half-bracket glyph in flame.
 */
export function Breadcrumb({ items }: BreadcrumbProps) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="font-pixel flex flex-wrap items-center gap-x-2 gap-y-1 text-[9px] uppercase tracking-widest"
    >
      {items.map((item, i) => {
        const last = i === items.length - 1;
        return (
          <React.Fragment key={`${item.label}-${i}`}>
            {item.href && !last ? (
              <Link
                href={item.href}
                className="text-bone-100/60 hover:text-flame-400"
              >
                {item.label}
              </Link>
            ) : (
              <span
                className={last ? "text-flame-400" : "text-bone-100/60"}
              >
                {item.label}
              </span>
            )}
            {!last ? (
              <span aria-hidden className="text-flame-400/60">
                ›
              </span>
            ) : null}
          </React.Fragment>
        );
      })}
    </nav>
  );
}
