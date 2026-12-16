import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import {
  UPLOAD_EXT_TO_MIME,
  UPLOAD_FILENAME_PATTERN,
  getUploadsDir,
} from '../../utils/uploads'

// Serves images saved by /api/admin/upload from the uploads storage folder.
export default defineEventHandler(async (event) => {
  const fileName = getRouterParam(event, 'path') || ''

  if (!UPLOAD_FILENAME_PATTERN.test(fileName)) {
    throw createError({ statusCode: 404, statusMessage: 'Not found.' })
  }

  const ext = fileName.slice(fileName.lastIndexOf('.') + 1)
  let data: Buffer
  try {
    data = await readFile(resolve(getUploadsDir(), fileName))
  } catch {
    throw createError({ statusCode: 404, statusMessage: 'Not found.' })
  }

  setResponseHeaders(event, {
    'Content-Type': UPLOAD_EXT_TO_MIME[ext] || 'application/octet-stream',
    'Content-Length': String(data.length),
    // File names include a timestamp and are never overwritten, so they can be cached for good.
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  })
  return data
})
