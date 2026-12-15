export const paymentMethodValues = ["TRANSFERENCIA", "MERCADO_PAGO", "MODO"] as const;

export type PaymentMethod = (typeof paymentMethodValues)[number];

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  TRANSFERENCIA: "Transferencia bancaria — Banco Nación",
  MERCADO_PAGO: "Mercado Pago",
  MODO: "MODO"
};

export function manualPaymentProvider(method: PaymentMethod): "BANCO_NACION" | "REFERENCIA_MANUAL" {
  return method === "TRANSFERENCIA" ? "BANCO_NACION" : "REFERENCIA_MANUAL";
}
