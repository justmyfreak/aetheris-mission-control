import { redirect } from "next/navigation";

/**
 * Root → Memory. Memory is the daily-driver entry point per the brief.
 * If we later add an overview/HUD home, this becomes that screen.
 */
export default function RootPage() {
  redirect("/memory");
}
