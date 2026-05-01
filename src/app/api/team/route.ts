import { NextResponse } from "next/server";
import { listCrew } from "@/lib/data/team";

export const dynamic = "force-dynamic";

export async function GET() {
  const crew = await listCrew();
  return NextResponse.json({ crew });
}
