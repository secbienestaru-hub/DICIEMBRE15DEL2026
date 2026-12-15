import { describe, expect, it } from "vitest";
import { appRouter } from "./index";

describe("security session actions", () => {
  it("rejects a session revocation request without a session id before touching the database", async () => {
    const caller = appRouter.createCaller({
      user: {
        id: "supervisor-1",
        email: "supervisor@example.invalid",
        dni: null,
        matriculaUniversitaria: null,
        carrera: null,
        phone: null,
        firstName: "Supervisor",
        lastName: "Test",
        role: "SUPERVISOR",
        status: "ACTIVE",
        isDemo: false,
        twoFactorEnabled: true,
        twoFactorVerified: true
      },
      req: {} as never,
      requestId: "req-security"
    });

    await expect(caller.system.securityAction({
      action: "REVOKE_SESSION",
      reason: "Revocar una sesión sospechosa.",
      severity: "ALTA"
    })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});
