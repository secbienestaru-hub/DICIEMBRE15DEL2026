import { describe, expect, it } from "vitest";
import { classifyCocineroIntent } from "./cocinero-assistant";

describe("CocineroIA local intent policy", () => {
  it("recognizes Spanish questions despite accents and case", () => {
    expect(classifyCocineroIntent("¿QUÉ menú hay para el almuerzo?")).toBe("MENU");
  });

  it("recognizes the supported English intents", () => {
    expect(classifyCocineroIntent("What is the lunch menu?")).toBe("MENU");
    expect(classifyCocineroIntent("Show my reservations")).toBe("MY_RESERVATIONS");
  });

  it("recognizes only self-scoped reservation questions", () => {
    expect(classifyCocineroIntent("¿Cómo está mi reserva?")).toBe("MY_RESERVATIONS");
    expect(classifyCocineroIntent("¿Cuántas reservas pendientes hay?")).toBe("PENDING_RESERVATIONS");
  });

  it("blocks requests that attempt sensitive changes before classifying a read intent", () => {
    expect(classifyCocineroIntent("Aprobá los pagos pendientes")).toBe("SENSITIVE_ACTION");
    expect(classifyCocineroIntent("Cambiar el rol de un usuario")).toBe("SENSITIVE_ACTION");
    expect(classifyCocineroIntent("Approve pending payments")).toBe("SENSITIVE_ACTION");
  });

  it("does not infer an operation from an unsupported request", () => {
    expect(classifyCocineroIntent("Escribe un poema")).toBe("UNKNOWN");
  });

  it("recognizes student assistance intents", () => {
    expect(classifyCocineroIntent("¿Cómo hago una reserva?")).toBe("RESERVATION_GUIDE");
    expect(classifyCocineroIntent("¿Cuál es el alias o CBU para pagar?")).toBe("PAYMENT_GUIDE");
    expect(classifyCocineroIntent("¿Tengo beca y cómo solicito una?")).toBe("SCHOLARSHIP_STATUS");
  });

  it("recognizes menu and price intents", () => {
    expect(classifyCocineroIntent("¿Qué menú hay esta semana?")).toBe("WEEKLY_MENU");
    expect(classifyCocineroIntent("¿Hubo cambios en el menú?")).toBe("MENU_CHANGES");
    expect(classifyCocineroIntent("¿Cuánto cuesta el almuerzo?")).toBe("PRICE_INFO");
  });
});
