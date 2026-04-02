import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

const secret = new TextEncoder().encode(
  process.env.JWT_SECRET ?? "dev-secret"
);

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  site: string;
  authLevel: string;
}

export async function createSession(user: SessionUser) {
  const token = await new SignJWT({ ...user })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .sign(secret);
  const jar = await cookies();
  jar.set("auth-token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7,
    path: "/",
  });
}

const DEV_SESSION: SessionUser = {
  id: "dev",
  name: "Dev User",
  email: "dev@lumin.health",
  site: "ALL",
  authLevel: "SITE_ADMIN",
};

export async function getSession(): Promise<SessionUser | null> {
  if (process.env.NODE_ENV !== "production") return DEV_SESSION;
  try {
    const jar = await cookies();
    const token = jar.get("auth-token")?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, secret);
    return payload as unknown as SessionUser;
  } catch {
    return null;
  }
}

export async function clearSession() {
  const jar = await cookies();
  jar.delete("auth-token");
}
