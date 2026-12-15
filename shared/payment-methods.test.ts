import { describe, expect, it } from "vitest";
import { manualPaymentProvider, paymentMethodValues } from "./payment-methods";

describe("manual payment provider mapping", () => {
  it("keeps Banco Nación transfers separate from other manual payment references", () => {
    expect(manualPaymentProvider("TRANSFERENCIA")).toBe("BANCO_NACION");
    expect(manualPaymentProvider("MERCADO_PAGO")).toBe("REFERENCIA_MANUAL");
    expect(manualPaymentProvider("MODO")).toBe("REFERENCIA_MANUAL");
    expect(paymentMethodValues).toContain("TRANSFERENCIA");
  });
});
