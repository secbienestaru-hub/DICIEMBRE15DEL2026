import { describe, expect, it } from "vitest";
import { canReadCocineroModule, classifyCocineroModule } from "./cocinero-modules";

describe("CocineroIA module routing", () => {
  it("recognizes module-wide requests and existing application areas", () => {
    expect(classifyCocineroModule("Dame un estado general de todos los módulos")).toBe("TODOS");
    expect(classifyCocineroModule("¿Cómo está la cocina y producción?")).toBe("COCINA");
    expect(classifyCocineroModule("¿Tengo notificaciones nuevas?")).toBe("NOTIFICACIONES");
  });

  it("does not grant access to restricted module data based on the model's selection", () => {
    expect(canReadCocineroModule("FINANZAS", "ALUMNO")).toBe(false);
    expect(canReadCocineroModule("FINANZAS", "SUPERVISOR")).toBe(true);
    expect(canReadCocineroModule("INVENTARIO", "SUPERVISOR")).toBe(false);
    expect(canReadCocineroModule("RESERVAS", "ALUMNO")).toBe(true);
  });
});
