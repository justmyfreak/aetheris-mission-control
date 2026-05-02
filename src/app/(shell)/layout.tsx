import * as React from "react";
import { Sidebar } from "@/components/shell/sidebar";
import { EventsBridge } from "@/lib/events/bridge";

/**
 * Shell layout: persistent sidebar on the left, screen content on the right.
 *
 * Wraps every route inside the `(shell)` group. `/dev/*` lives outside this
 * group and stays unchrome'd for raw component showcases.
 */
export default function ShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-svh w-full">
      <EventsBridge />
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
