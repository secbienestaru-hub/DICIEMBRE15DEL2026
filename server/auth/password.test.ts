import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("local admin passwords", () => {
  it("hashes passwords and verifies only the matching value", async () => {
    const encoded = await hashPassword("a-local-admin-password");

    expect(encoded).toMatch(/^scrypt\$32768\$8\$1\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
    await expect(verifyPassword("a-local-admin-password", encoded)).resolves.toBe(true);
    await expect(verifyPassword("a-different-password", encoded)).resolves.toBe(false);
  });

  it("rejects malformed or unsupported password hashes", async () => {
    await expect(verifyPassword("password", "plain-text-password")).resolves.toBe(false);
    await expect(verifyPassword("password", "scrypt$16384$8$1$00$00")).resolves.toBe(false);
  });
});
