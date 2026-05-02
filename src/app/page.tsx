import { redirect } from "next/navigation";

/**
 * Root → Overview. Overview is the tactical-ops HUD that sells the project:
 * party-status grid, active mission highlight, live activity tail.
 */
export default function RootPage() {
  redirect("/overview");
}
