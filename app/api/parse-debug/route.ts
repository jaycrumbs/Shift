import { NextRequest, NextResponse } from "next/server";
import { parsePastedSchedule } from "@/lib/parse-schedule";

export async function POST(req: NextRequest) {
  const { raw, year } = await req.json();
  const lines = raw.split("\n").slice(0, 10).map((l: string, i: number) => ({
    index: i,
    raw: JSON.stringify(l),
    cols: l.split("\t").map((c: string) => c.slice(0, 40)),
  }));
  const parsed = parsePastedSchedule(raw, "NEWTON", year ?? 2026);
  return NextResponse.json({ firstLines: lines, parsed: parsed.slice(0, 5), total: parsed.length });
}
