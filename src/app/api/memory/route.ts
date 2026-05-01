import { NextResponse } from "next/server";
import { listMemoryEntries } from "@/lib/data/memory";

export const dynamic = "force-dynamic";

export async function GET() {
  const entries = await listMemoryEntries();
  return NextResponse.json({ entries });
}
