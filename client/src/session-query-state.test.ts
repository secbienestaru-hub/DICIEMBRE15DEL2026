import { describe, expect, it } from "vitest";
import { shouldPreserveAppAfterSessionRefetchError } from "./session-query-state";

describe("shouldPreserveAppAfterSessionRefetchError", () => {
  it("preserves the current app after a temporary refetch failure", () => {
    expect(shouldPreserveAppAfterSessionRefetchError(true, 503)).toBe(true);
    expect(shouldPreserveAppAfterSessionRefetchError(true)).toBe(true);
  });

  it("does not preserve stale app access after an authorization failure", () => {
    expect(shouldPreserveAppAfterSessionRefetchError(true, 401)).toBe(false);
    expect(shouldPreserveAppAfterSessionRefetchError(true, 403)).toBe(false);
  });

  it("does not suppress the initial session error screen", () => {
    expect(shouldPreserveAppAfterSessionRefetchError(false, 503)).toBe(false);
  });
});
