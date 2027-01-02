/** Above the largest size the API publishes (1600 px), so nothing visible is lost. */
const MAX_SIDE = 2000;
const JPEG_QUALITY = 0.88;
/** Lighter files upload fast enough as they are. */
const MIN_BYTES_TO_REDUCE = 500 * 1024;

/**
 * Makes a photo lighter before uploading it, so it goes up fast on mobile data. Only a help: the API
 * is the one that publishes the final sizes and removes the metadata, so any problem here returns the
 * original file. Don't use it for QR codes or payment proofs.
 */
export async function reduceImage(file: File): Promise<File> {
  if (file.size < MIN_BYTES_TO_REDUCE || typeof createImageBitmap !== 'function') return file;

  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });

    try {
      const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');

      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);

      const context = canvas.getContext('2d');

      if (!context) return file;

      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      // The same type keeps the transparency of a PNG or WebP. Safari can't write WebP and answers a PNG.
      const blob = await new Promise<Blob | null>(resolve => {
        canvas.toBlob(resolve, file.type, JPEG_QUALITY);
      });

      return blob && blob.size < file.size ? new File([blob], file.name, { type: blob.type }) : file;
    } finally {
      bitmap.close();
    }
  } catch {
    return file;
  }
}
