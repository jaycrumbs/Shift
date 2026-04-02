import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const [requests, shifts] = await Promise.all([
    prisma.coverageRequest.findMany({
      where: { status: { not: "CANCELLED" } },
      include: { scheduledShift: { select: { staffName: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.scheduledShift.findMany({ where: { calledOut: true } }),
  ]);

  const total = requests.length;
  const filled = requests.filter((r) => r.status === "FILLED").length;
  const open = requests.filter((r) => r.status === "OPEN").length;
  const fillRate = total > 0 ? Math.round((filled / total) * 100) : 0;

  // By site
  const bySite: Record<string, { total: number; filled: number }> = {};
  for (const r of requests) {
    if (!bySite[r.site]) bySite[r.site] = { total: 0, filled: 0 };
    bySite[r.site].total++;
    if (r.status === "FILLED") bySite[r.site].filled++;
  }

  // By role group
  const byRole: Record<string, { total: number; filled: number }> = {};
  for (const r of requests) {
    if (!byRole[r.roleGroup]) byRole[r.roleGroup] = { total: 0, filled: 0 };
    byRole[r.roleGroup].total++;
    if (r.status === "FILLED") byRole[r.roleGroup].filled++;
  }

  // By day of week
  const byDow: Record<string, number> = { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0 };
  const dowNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  for (const r of requests) {
    const dow = dowNames[new Date(r.date + "T00:00:00").getDay()];
    byDow[dow] = (byDow[dow] ?? 0) + 1;
  }

  // Staff with most call-outs
  const staffCount: Record<string, number> = {};
  for (const s of shifts) {
    staffCount[s.staffName] = (staffCount[s.staffName] ?? 0) + 1;
  }
  const topStaff = Object.entries(staffCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([name, count]) => ({ name, count }));

  // Recent call-outs (last 20)
  const recent = requests.slice(0, 20).map((r) => ({
    id: r.id,
    date: r.date,
    site: r.site,
    roleGroup: r.roleGroup,
    status: r.status,
    staffName: r.scheduledShift?.staffName ?? null,
    claimedByName: r.claimedByName,
    createdAt: r.createdAt,
  }));

  return NextResponse.json({ total, filled, open, fillRate, bySite, byRole, byDow, topStaff, recent });
}
