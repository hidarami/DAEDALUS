/** Re-encode a photo as a JPEG capped in size, so storage and OCR stay fast. EXIF rotation is applied. */
export async function prepareImage(file: File, shrink: boolean) {
  const bmp = await createImageBitmap(file);
  const max = shrink ? 2000 : 4000, k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  c.getContext("2d")!.drawImage(bmp, 0, 0, w, h); bmp.close?.();
  const blob = await new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error("encode failed"))), "image/jpeg", 0.88));
  return { blob, w, h };
}
