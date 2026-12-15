import { describe, expect, it } from "vitest";
import { getAdminTwoFactorStep } from "./admin-two-factor-flow";

describe("admin two-factor flow", () => {
  it("asks Google-authenticated admins only for TOTP even without a local password", () => {
    expect(getAdminTwoFactorStep({
      passwordConfigured: false,
      primaryAuthVerified: true,
      totpEnabled: true
    })).toBe("verify");
  });

  it("starts TOTP enrollment without asking for a local password after Google login", () => {
    expect(getAdminTwoFactorStep({
      passwordConfigured: false,
      primaryAuthVerified: true,
      totpEnabled: false
    })).toBe("enroll");
  });

  it("keeps local password setup for an unverified local/demo session", () => {
    expect(getAdminTwoFactorStep({
      passwordConfigured: false,
      primaryAuthVerified: false,
      totpEnabled: false
    })).toBe("password-setup");
  });

  it("keeps the local password challenge for an unverified session with a password", () => {
    expect(getAdminTwoFactorStep({
      passwordConfigured: true,
      primaryAuthVerified: false,
      totpEnabled: true
    })).toBe("password");
  });
});
