import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { loginAttempt, user } = vi.hoisted(() => ({
  loginAttempt: {
    count: vi.fn(),
    create: vi.fn(),
    deleteMany: vi.fn(),
  },
  user: { findUnique: vi.fn() },
}));

vi.mock("@/lib/prisma", () => ({ prisma: { loginAttempt, user } }));
vi.mock("@/lib/auth", () => ({
  attachSessionCookie: vi.fn(),
  isHttpsRequest: vi.fn(() => false),
  verifyPassword: vi.fn(),
}));

import { POST } from "./route";

describe("POST /api/auth/login", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    loginAttempt.count.mockResolvedValue(0);
    loginAttempt.create.mockResolvedValue({});
    loginAttempt.deleteMany.mockResolvedValue({ count: 0 });
  });

  it("returns 429 after five failed attempts in the active window", async () => {
    loginAttempt.count.mockResolvedValue(5);
    const request = new NextRequest("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": "203.0.113.10" },
      body: JSON.stringify({ email: "user@example.com", password: "wrong-pass" }),
    });

    const response = await POST(request);
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("900");
    expect(user.findUnique).not.toHaveBeenCalled();
  });

  it("records a failed attempt without revealing whether the email exists", async () => {
    user.findUnique.mockResolvedValue(null);
    const request = new NextRequest("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": "203.0.113.10" },
      body: JSON.stringify({ email: "missing@example.com", password: "wrong-pass" }),
    });

    const response = await POST(request);
    expect(response.status).toBe(401);
    expect(loginAttempt.create).toHaveBeenCalledOnce();
    expect(await response.json()).toEqual({ error: "Invalid email or password." });
  });
});
