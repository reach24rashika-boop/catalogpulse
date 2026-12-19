import { SignJWT, jwtVerify } from "jose";
import type { SessionUser, UserRole } from "@/types/catalog";

export const SESSION_COOKIE_NAME = "cp_session";

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("JWT_SECRET must be configured with at least 16 characters.");
    }
    return new TextEncoder().encode("catalogpulse-dev-fallback-secret-key");
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    name: user.name,
    email: user.email,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    const id = payload.sub;
    const name = payload.name;
    const email = payload.email;
    const role = payload.role;

    if (
      typeof id !== "string" ||
      typeof name !== "string" ||
      typeof email !== "string" ||
      (role !== "ADMIN" && role !== "MANAGER" && role !== "VIEWER")
    ) {
      return null;
    }

    return { id, name, email, role: role as UserRole };
  } catch {
    return null;
  }
}
