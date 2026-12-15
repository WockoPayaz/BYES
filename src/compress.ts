export async function compress(file: File): Promise<Blob> {
  if (
    !["image/jpeg", "image/png"].includes(file.type) ||
    file.size > 20 * 1024 * 1024
  )
    throw new Error(
      "Choose a JPEG or PNG photo under 20 MB. Export HEIC photos as JPEG first.",
    );
  const image = await createImageBitmap(file).catch(() => {
    throw new Error("This photo could not be opened. Try another JPEG or PNG.");
  });
  try {
    const ratio = Math.min(
      1,
      1900 / Math.max(image.width, image.height),
      Math.sqrt(3_000_000 / (image.width * image.height)),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * ratio));
    canvas.height = Math.max(1, Math.round(image.height * ratio));
    const ctx = canvas.getContext("2d");
    if (!ctx)
      throw new Error("Photo processing is unavailable in this browser.");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    let blob: Blob | null = null;
    for (const quality of [0.9, 0.82, 0.74]) {
      blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality),
      );
      if (blob && blob.size <= 512_000) break;
    }
    if (!blob || blob.size > 2 * 1024 * 1024)
      throw new Error("Crop this image closer to the document and try again.");
    return blob;
  } finally {
    image.close();
  }
}
