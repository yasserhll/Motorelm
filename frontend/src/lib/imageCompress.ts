/**
 * Shrinks photos in the browser before upload.
 *
 * Phone photos are typically 3–8 MB, but the API accepts at most 2 MB per
 * image (Admin\ProductController / CategoryController: max:2048). Resizing to
 * MAX_SIDE px and re-encoding (WebP, or JPEG where the browser can't encode
 * WebP, e.g. older Safari) brings them to ~150–600 KB: uploads always pass,
 * are much faster on weak connections, and take less room in the offline queue.
 */
const MAX_SIDE = 1920;
const QUALITY = 0.82;
/** Below this size and resolution, the file is sent untouched. */
const KEEP_IF_UNDER = 900 * 1024;
/** Server limit (KB) — mirrored from the API validation rules. */
export const MAX_UPLOAD_BYTES = 2048 * 1024;

async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close?: () => void }> {
  if ('createImageBitmap' in window) {
    try {
      // imageOrientation: respect EXIF rotation of phone photos
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch { /* fall back to <img> */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight };
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise(resolve => canvas.toBlob(resolve, type, QUALITY));
}

export async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) return file;
  let decoded;
  try {
    decoded = await decode(file);
  } catch {
    return file; // unreadable format: let the server validate it
  }
  const { source, width, height, close } = decoded;
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
    if (scale === 1 && file.size <= KEEP_IF_UNDER) return file;

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.imageSmoothingQuality = 'high';

    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    let blob = await toBlob(canvas, 'image/webp');
    let ext = 'webp';
    if (!blob || blob.type !== 'image/webp') {
      // JPEG has no transparency: paint a white background first
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = 'source-over';
      blob = await toBlob(canvas, 'image/jpeg');
      ext = 'jpg';
    }
    if (!blob || blob.size >= file.size) return file;

    const base = file.name.replace(/\.[^.]+$/, '') || 'photo';
    return new File([blob], `${base}.${ext}`, { type: blob.type, lastModified: Date.now() });
  } finally {
    close?.();
  }
}

export function compressImages(files: File[]): Promise<File[]> {
  return Promise.all(files.map(compressImage));
}
