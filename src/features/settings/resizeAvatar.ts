/** Square size the picture is stored at: sharp at 2x for the largest avatar (96px). */
const SIZE = 256
/** Accept phone photos, but refuse anything absurd before decoding it. */
export const MAX_SOURCE_BYTES = 15 * 1024 * 1024

/**
 * Centre-crops an image file to a square and re-encodes it small (WebP, or JPEG where the browser
 * cannot encode WebP). Re-encoding also strips metadata such as the photo's location.
 */
export async function resizeAvatar(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  try {
    const side = Math.min(bitmap.width, bitmap.height)
    const canvas = document.createElement('canvas')
    canvas.width = SIZE
    canvas.height = SIZE
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas is not available')
    context.imageSmoothingQuality = 'high'
    context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE)
    const encode = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.86))
    const webp = await encode('image/webp')
    if (webp && webp.type === 'image/webp') return webp
    const jpeg = await encode('image/jpeg')
    if (!jpeg) throw new Error('Could not encode the picture')
    return jpeg
  } finally {
    bitmap.close()
  }
}
