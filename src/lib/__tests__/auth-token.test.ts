import { describe, expect, it } from "vitest";
import { signSessionToken, verifySessionToken } from "@/lib/auth-token";

describe("auth-token JWT lifecycle", () => {
  it("signs and verifies a valid user session payload", async () => {
    const token = await signSessionToken({
      id: "user_123",
      name: "Rashika Yadav",
      email: "admin@catalogpulse.dev",
      role: "ADMIN",
    });

    const decoded = await verifySessionToken(token);
    expect(decoded).toEqual({
      id: "user_123",
      name: "Rashika Yadav",
      email: "admin@catalogpulse.dev",
      role: "ADMIN",
    });
  });

  it("returns null for tampered or malformed tokens", async () => {
    expect(await verifySessionToken("invalid.jwt.token")).toBeNull();
  });
});
