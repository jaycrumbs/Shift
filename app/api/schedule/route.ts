import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { parsePastedSchedule } from "@/lib/parse-schedule";

export async function GET(req: NextRequest) {
  const site = req.nextUrl.searchParams.get("site");
  const date = req.nextUrl.searchParams.get("date");
  const month = req.nextUrl.searchParams.get("month"); // YYYY-MM
  const staffName = req.nextUrl.searchParams.get("staffName");
  const startDate = req.nextUrl.searchParams.get("startDate");
  const endDate = req.nextUrl.searchParams.get("endDate");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = {};
  if (site) where.site = site;
  if (staffName) where.staffName = staffName;
  if (date) {
    where.date = date;
  } else if (startDate && endDate) {
    where.date = { gte: startDate, lte: endDate };
  } else if (month) {
    where.date = { gte: `${month}-01`, lte: `${month}-31` };
  }

  const shifts = await prisma.scheduledShift.findMany({
    where,
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
    include: { coverageRequest: true },
  });
  return NextResponse.json(shifts);
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { raw, site, year } = await req.json();
  if (!raw || !site || !year)
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });

  const days = parsePastedSchedule(raw, site, year);
  if (days.length === 0)
    return NextResponse.json({ error: "No valid shifts parsed" }, { status: 400 });

  const created = await prisma.$transaction(
    days.flatMap((day) =>
      day.shifts.map((s) =>
        prisma.scheduledShift.create({
          data: {
            staffName: s.staffName,
            site,
            date: day.date,
            startTime: s.startTime,
            endTime: s.endTime,
            notes: day.notes || null,
          },
        })
      )
    )
  );

  return NextResponse.json({ imported: created.length });
}

export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await req.json();

  const shift = await prisma.scheduledShift.findUnique({ where: { id }, include: { coverageRequest: true } });
  if (!shift) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (shift.coverageRequest?.status === "OPEN") {
    await prisma.coverageRequest.update({ where: { id: shift.coverageRequest.id }, data: { status: "CANCELLED" } });
  }

  await prisma.scheduledShift.update({ where: { id }, data: { calledOut: false } });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { site, date } = await req.json();
  const where: Record<string, string> = {};
  if (site) where.site = site;
  if (date) where.date = date;
  const { count } = await prisma.scheduledShift.deleteMany({ where });
  return NextResponse.json({ deleted: count });
}
