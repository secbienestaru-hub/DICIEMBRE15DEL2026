import { describe, expect, it } from "vitest";
import { getSafeOAuthErrorCode } from "./oauth-error-code";

describe("getSafeOAuthErrorCode", () => {
  it("returns known OAuth protocol codes for diagnosis", () => {
    expect(getSafeOAuthErrorCode({ code: "invalid_grant" })).toBe("invalid_grant");
  });

  it("does not copy arbitrary error values into logs", () => {
    expect(getSafeOAuthErrorCode({ code: "client-secret-value" })).toBe("UNKNOWN");
    expect(getSafeOAuthErrorCode(new Error("token details"))).toBe("UNKNOWN");
    expect(getSafeOAuthErrorCode(null)).toBe("UNKNOWN");
  });
});
