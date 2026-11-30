import { THUMBNAIL_RULES } from '@/content';

/**
 * Turns a picture file the player chose into a THUMBNAIL_RULES.size square
 * PNG data URL: the middle square of the picture, scaled down. Browser only
 * (it needs a canvas), so it lives here and not in src/sim.
 */
/** Raster picture types the browser can decode. SVG is left out on purpose. */
const ACCEPTED = /^image\/(png|jpe?g|gif|webp|avif|bmp)$/;
const MAX_FILE_BYTES = 20 * 1024 * 1024;

export async function pictureToThumbnail(file: Blob): Promise<string> {
  // Only real raster pictures, and not huge ones. The result is always a fresh
  // PNG drawn on a canvas, so nothing from the original file (metadata, scripts
  // in an SVG) survives into the game.
  if (!ACCEPTED.test(file.type)) throw new Error('Not a supported picture.');
  if (file.size > MAX_FILE_BYTES) throw new Error('That picture is too large.');
  const bitmap = await createImageBitmap(file);
  try {
    const { size } = THUMBNAIL_RULES;
    const side = Math.min(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is not available.');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      size,
      size,
    );
    return canvas.toDataURL('image/png');
  } finally {
    bitmap.close();
  }
}
