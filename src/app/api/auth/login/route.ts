import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { attachSessionCookie, isHttpsRequest, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;

function getClientAddress(request: NextRequest): string {
  // Configure the deployment proxy to overwrite this header, not append untrusted input.
  return request.headers.get("x-real-ip")?.trim() || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid login payload." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const identifier = `${getClientAddress(request)}:${email}`;
    const windowStart = new Date(Date.now() - LOGIN_WINDOW_MS);
    const failedAttempts = await prisma.loginAttempt.count({
      where: { identifier, createdAt: { gte: windowStart } },
    });

    if (failedAttempts >= MAX_FAILED_ATTEMPTS) {
      return NextResponse.json(
        { error: "Too many failed sign-in attempts. Try again in 15 minutes." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(LOGIN_WINDOW_MS / 1000)) } }
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });
    const isValid = user ? await verifyPassword(parsed.data.password, user.passwordHash) : false;
    if (!user || !isValid) {
      await prisma.loginAttempt.create({ data: { identifier } });
      await prisma.loginAttempt.deleteMany({ where: { createdAt: { lt: windowStart } } });
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }
    await prisma.loginAttempt.deleteMany({ where: { identifier } });

    const sessionUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };

    const response = NextResponse.json({ user: sessionUser }, { status: 200 });
    await attachSessionCookie(response, sessionUser, isHttpsRequest(request));
    return response;
  } catch {
    return NextResponse.json({ error: "Unable to process login request." }, { status: 500 });
  }
}
