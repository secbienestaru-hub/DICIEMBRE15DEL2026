import { describe, expect, it } from "vitest";
import { isValidPaymentQrImage } from "./qr-image";

describe("isValidPaymentQrImage", () => {
  it("accepts supported image signatures", () => {
    expect(isValidPaymentQrImage(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), "image/png")).toBe(true);
    expect(isValidPaymentQrImage(Buffer.from([0xff, 0xd8, 0xff]), "image/jpeg")).toBe(true);
    expect(isValidPaymentQrImage(Buffer.from("RIFF0000WEBP"), "image/webp")).toBe(true);
  });

  it("rejects mismatched and unsupported image signatures", () => {
    expect(isValidPaymentQrImage(Buffer.from("<svg/>"), "image/png")).toBe(false);
    expect(isValidPaymentQrImage(Buffer.from([0xff, 0xd8, 0xff]), "image/png")).toBe(false);
    expect(isValidPaymentQrImage(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), "image/svg+xml")).toBe(false);
  });
});
