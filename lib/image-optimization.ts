const MAX_SOURCE_SIZE = 30 * 1024 * 1024;
const MAX_UPLOAD_SIZE = 10 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 1800;

async function decodeImage(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; release: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch {
      // Fall back to the browser's image decoder for formats createImageBitmap cannot open.
    }
  }

  const preview = URL.createObjectURL(file);
  const image = new window.Image();
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("This image could not be opened."));
      image.src = preview;
    });
  } catch {
    URL.revokeObjectURL(preview);
    throw new Error("This image could not be opened. Try a JPEG, PNG, or WebP image.");
  }
  return {
    source: image,
    width: image.naturalWidth,
    height: image.naturalHeight,
    release: () => {
      URL.revokeObjectURL(preview);
      image.src = "";
    }
  };
}

export async function optimizeProductImage(file: File): Promise<File> {
  if (!["image/jpeg", "image/png", "image/webp", "image/avif", "image/heic", "image/heif"].includes(file.type)) {
    throw new Error("Choose a JPEG, PNG, WebP, AVIF, or HEIC image.");
  }
  if (file.size > MAX_SOURCE_SIZE) throw new Error("Choose an image smaller than 30 MB.");

  const decoded = await decodeImage(file);
  if (!decoded.width || !decoded.height) {
    decoded.release();
    throw new Error("This image has invalid dimensions. Choose another image.");
  }
  const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(decoded.width, decoded.height));
  const canvas = document.createElement("canvas");
  try {
    canvas.width = Math.max(1, Math.round(decoded.width * scale));
    canvas.height = Math.max(1, Math.round(decoded.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image optimization is unavailable in this browser.");
    context.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);
  } finally {
    decoded.release();
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(result => result
      ? resolve(result)
      : reject(new Error("Could not optimize this image. Try another file.")), "image/webp", 0.82);
  });
  if (blob.size > MAX_UPLOAD_SIZE) throw new Error("The optimized image is still larger than 10 MB.");

  const extension = blob.type === "image/webp" ? "webp" : blob.type === "image/jpeg" ? "jpg" : "png";
  const name = file.name.replace(/\.[^.]+$/, "") || "product-image";
  return new File([blob], `${name}.${extension}`, { type: blob.type, lastModified: Date.now() });
}
