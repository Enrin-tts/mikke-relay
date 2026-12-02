const MAX_EDGE = 1440;

/**
 * Draw the photo onto a new canvas and export JPEG.
 * The new file has only pixels, so EXIF and GPS are not copied.
 */
export async function stripExifAndResize(file: File) {
  if (!file.type.startsWith("image/")) {
    throw new Error("画像ファイルを選んでください");
  }

  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("この画像は読み込めませんでした");
  });

  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("画像を処理できませんでした");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", 0.82);
    });
    if (!blob) throw new Error("画像を処理できませんでした");
    return blob;
  } finally {
    bitmap.close();
  }
}
