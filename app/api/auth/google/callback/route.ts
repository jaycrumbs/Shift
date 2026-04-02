import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { decodeJwt } from "jose";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  if (error) {
    return NextResponse.redirect(new URL("/login?error=access_denied", req.url));
  }

  if (!code || !state) {
    return NextResponse.redirect(new URL("/login?error=invalid_request", req.url));
  }

  const jar = await cookies();
  const storedState = jar.get("oauth-state")?.value;
  jar.delete("oauth-state");

  if (!storedState || storedState !== state) {
    return NextResponse.redirect(new URL("/login?error=state_mismatch", req.url));
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: process.env.GOOGLE_REDIRECT_URI!,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    return NextResponse.redirect(new URL("/login?error=token_exchange_failed", req.url));
  }

  const { id_token } = await tokenRes.json();

  const claims = decodeJwt(id_token) as {
    email: string;
    name: string;
    sub: string;
    email_verified: boolean;
  };

  if (!claims.email?.endsWith("@lumin.health")) {
    return NextResponse.redirect(new URL("/login?error=unauthorized_domain", req.url));
  }

  if (!claims.email_verified) {
    return NextResponse.redirect(new URL("/login?error=email_not_verified", req.url));
  }

  const user = await prisma.user.upsert({
    where: { email: claims.email },
    update: { name: claims.name },
    create: {
      email: claims.email,
      name: claims.name,
      site: "ALL",
      authLevel: "SITE_ADMIN",
    },
  });

  await createSession({
    id: user.id,
    name: user.name,
    email: user.email,
    site: user.site,
    authLevel: user.authLevel,
  });

  return NextResponse.redirect(new URL("/dashboard", req.url));
}
