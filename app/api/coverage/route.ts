import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const site = req.nextUrl.searchParams.get("site");
  const date = req.nextUrl.searchParams.get("date");
  const where: Record<string, unknown> = {};
  if (site) where.site = site;
  if (date) where.date = date;
  const requests = await prisma.coverageRequest.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: { scheduledShift: true, createdBy: { select: { name: true } } },
  });
  return NextResponse.json(requests);
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { site, roleGroup, date, startTime, endTime, notes, scheduledShiftId } = await req.json();
  if (!site || !roleGroup || !date || !startTime || !endTime)
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });

  if (scheduledShiftId) {
    await prisma.scheduledShift.update({
      where: { id: scheduledShiftId },
      data: { calledOut: true },
    });

    // Reopen an existing cancelled request rather than creating a duplicate
    const existing = await prisma.coverageRequest.findUnique({ where: { scheduledShiftId } });
    if (existing) {
      const updated = await prisma.coverageRequest.update({
        where: { id: existing.id },
        data: { status: "OPEN", site, roleGroup, date, startTime, endTime, notes: notes || null },
      });
      const claimUrl = `${process.env.APP_URL}/claim/${updated.claimToken}`;
      return NextResponse.json({ ...updated, claimUrl });
    }
  }

  const request = await prisma.coverageRequest.create({
    data: {
      site, roleGroup, date, startTime, endTime,
      notes: notes || null,
      createdById: session.id,
      ...(scheduledShiftId ? { scheduledShiftId } : {}),
    },
  });
  const claimUrl = `${process.env.APP_URL}/claim/${request.claimToken}`;
  return NextResponse.json({ ...request, claimUrl });
}

export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id, status } = await req.json();
  const updated = await prisma.coverageRequest.update({
    where: { id },
    data: { status },
  });
  return NextResponse.json(updated);
}
