import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const request = await prisma.coverageRequest.findUnique({
    where: { claimToken: token },
    include: { scheduledShift: true },
  });
  if (!request) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(request);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { name } = await req.json();
  if (!name?.trim()) return NextResponse.json({ error: "Name is required" }, { status: 400 });

  const request = await prisma.coverageRequest.findUnique({ where: { claimToken: token } });
  if (!request) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (request.status === "FILLED")
    return NextResponse.json({ error: "ALREADY_FILLED", claimedByName: request.claimedByName }, { status: 409 });
  if (request.status === "CANCELLED")
    return NextResponse.json({ error: "CANCELLED" }, { status: 410 });

  const updated = await prisma.coverageRequest.update({
    where: { claimToken: token },
    data: { status: "FILLED", claimedByName: name.trim(), claimedAt: new Date() },
  });
  return NextResponse.json(updated);
}
