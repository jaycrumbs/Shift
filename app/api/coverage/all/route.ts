import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const requests = await prisma.coverageRequest.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      scheduledShift: { select: { staffName: true } },
      createdBy: { select: { name: true } },
    },
  });
  return NextResponse.json(requests);
}
