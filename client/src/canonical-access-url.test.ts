import { describe, expect, it } from "vitest";
import { validateCanonicalAccessUrl } from "./canonical-access-url";

describe("validateCanonicalAccessUrl", () => {
  it("accepts a canonical HTTPS address with an application path", () => {
    expect(validateCanonicalAccessUrl("https://comedor.unca.edu.ar/comedor"))
      .toBe("https://comedor.unca.edu.ar/comedor");
  });

  it("rejects insecure or loopback destinations", () => {
    for (const value of [
      "http://localhost:5173/comedor",
      "http://192.168.1.25:5173/comedor",
      "https://localhost:5173/comedor",
      "https://127.0.0.1:5173/comedor"
    ]) {
      expect(() => validateCanonicalAccessUrl(value))
        .toThrow("El QR requiere una URL HTTPS accesible desde otros dispositivos");
    }
  });

  it("rejects URLs containing credentials, parameters, or fragments", () => {
    for (const value of [
      "https://user:password@comedor.unca.edu.ar/",
      "https://comedor.unca.edu.ar/?next=other-site",
      "https://comedor.unca.edu.ar/#registration"
    ]) {
      expect(() => validateCanonicalAccessUrl(value))
        .toThrow("La dirección canónica no puede incluir credenciales");
    }
  });
});
