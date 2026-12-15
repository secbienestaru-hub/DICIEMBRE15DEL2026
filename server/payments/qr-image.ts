export const paymentQrMimeTypes = ["image/jpeg", "image/png", "image/webp"] as const;

export function isValidPaymentQrImage(image: Buffer, mimeType: string): boolean {
  if (mimeType === "image/png") {
    return image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (mimeType === "image/jpeg") {
    return image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff;
  }
  return mimeType === "image/webp" &&
    image.toString("ascii", 0, 4) === "RIFF" &&
    image.toString("ascii", 8, 12) === "WEBP";
}
