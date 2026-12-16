import { isAbsolute, resolve } from 'node:path'

export const UPLOAD_MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
}

export const UPLOAD_EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
}

// Matches the names upload.post.ts generates, e.g. 1764330000000-sunday-service.jpg.
// Anything else (slashes, dots, "..") is rejected, which also blocks path traversal.
export const UPLOAD_FILENAME_PATTERN = /^\d+-[a-z0-9-]+\.(jpg|png|webp|avif)$/

/**
 * Where uploaded images are stored. This is deliberately outside `public/`:
 * a production build serves static files from `.output/public`, so files
 * written to `public/` at runtime would never be served.
 *
 * Override with UPLOADS_DIR (absolute, or relative to the working directory).
 * On a host with an ephemeral filesystem, point it at a persistent volume.
 */
export function getUploadsDir(): string {
  const configured = (process.env.UPLOADS_DIR || '').trim()
  if (!configured) return resolve(process.cwd(), '.data', 'uploads')
  return isAbsolute(configured) ? configured : resolve(process.cwd(), configured)
}

/** Checks the file's leading bytes so the stored type matches the real content. */
export function detectImageType(data: Buffer): string | null {
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
    return 'image/jpeg'
  }
  if (
    data.length >= 8 &&
    data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return 'image/png'
  }
  if (
    data.length >= 12 &&
    data.toString('ascii', 0, 4) === 'RIFF' &&
    data.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp'
  }
  if (data.length >= 12 && data.toString('ascii', 4, 8) === 'ftyp') {
    const brand = data.toString('ascii', 8, 12)
    if (brand === 'avif' || brand === 'avis') return 'image/avif'
  }
  return null
}
