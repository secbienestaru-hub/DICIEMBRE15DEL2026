export function validateCanonicalAccessUrl(value: string): string {
  const url = new URL(value);
  const isLoopback = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname);

  if (url.username || url.password || url.search || url.hash) {
    throw new Error("La dirección canónica no puede incluir credenciales, parámetros ni fragmentos.");
  }
  if (url.protocol !== "https:" || isLoopback) {
    throw new Error("El QR requiere una URL HTTPS accesible desde otros dispositivos.");
  }

  return url.toString();
}
