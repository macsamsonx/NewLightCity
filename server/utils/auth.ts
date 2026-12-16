import { createHmac, timingSafeEqual } from 'node:crypto'
import { eq } from 'drizzle-orm'
import type { H3Event } from 'h3'
import { getDb } from '../db'
import { adminUsers } from '../db/schema'
import type { AdminRole, AuthUser } from '../../shared/types/admin'

const COOKIE_NAME = 'nlc_admin_session'
const SESSION_MAX_AGE = 60 * 60 * 24 * 7 // 7 days
const MIN_SECRET_LENGTH = 32
const DEV_FALLBACK_SECRET = 'nlc-dev-only-session-secret-not-for-production'

// Values that have appeared in this codebase or its examples. They are public,
// so a server using one of them would accept forged session cookies.
const KNOWN_INSECURE_SECRETS = new Set([
  DEV_FALLBACK_SECRET,
  'nlc-fallback-secret',
  'newlightcity-local-session-secret-change-me',
  'replace-with-a-long-random-secret-key',
])

let warnedAboutDevSecret = false

function getSessionSecret(event: H3Event): string {
  const config = useRuntimeConfig(event)
  const secret = String(config.sessionSecret || process.env.SESSION_SECRET || '').trim()
  const isUsable = secret.length >= MIN_SECRET_LENGTH && !KNOWN_INSECURE_SECRETS.has(secret)

  if (isUsable) return secret

  if (process.env.NODE_ENV === 'production') {
    console.error(
      `[NLC auth] SESSION_SECRET is missing, shorter than ${MIN_SECRET_LENGTH} characters, or a known example value. Admin sign-in is disabled until it is set.`,
    )
    throw createError({
      statusCode: 500,
      statusMessage: 'Admin sign-in is unavailable: the server session secret is not configured.',
    })
  }

  if (!warnedAboutDevSecret) {
    warnedAboutDevSecret = true
    console.warn(
      '[NLC auth] SESSION_SECRET is not set to a strong value; using a development-only secret. Set it in .env before deploying.',
    )
  }
  return secret || DEV_FALLBACK_SECRET
}

function signPayload(payload: string, secret: string): string {
  const sig = createHmac('sha256', secret).update(payload).digest('hex')
  return `${payload}.${sig}`
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  return timingSafeEqual(bufA, bufB)
}

export function createUserSession(event: H3Event, user: AuthUser): void {
  const secret = getSessionSecret(event)
  const issuedAt = Date.now().toString()
  const payload = `u:${user.id}:${user.role}:${issuedAt}`
  const token = signPayload(payload, secret)

  setCookie(event, COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  })
}

export function clearAdminSession(event: H3Event): void {
  deleteCookie(event, COOKIE_NAME, { path: '/' })
}

export async function getAuthUser(event: H3Event): Promise<AuthUser | null> {
  // Memoize per request
  if ('_authUser' in event.context) {
    return event.context._authUser as AuthUser | null
  }

  const cookie = getCookie(event, COOKIE_NAME)
  if (!cookie) {
    event.context._authUser = null
    return null
  }

  const lastDot = cookie.lastIndexOf('.')
  if (lastDot <= 0) {
    event.context._authUser = null
    return null
  }

  const payload = cookie.slice(0, lastDot)
  const config = useRuntimeConfig(event)
  const secret = getSessionSecret(event)
  const expected = signPayload(payload, secret)

  if (!safeEqual(cookie, expected)) {
    event.context._authUser = null
    return null
  }

  const parts = payload.split(':')
  if (parts.length !== 4 || parts[0] !== 'u') {
    event.context._authUser = null
    return null
  }

  const userId = Number(parts[1])
  const issuedAt = Number(parts[3])
  if (!Number.isInteger(userId) || userId <= 0 || !Number.isFinite(issuedAt)) {
    event.context._authUser = null
    return null
  }

  if (Date.now() - issuedAt > SESSION_MAX_AGE * 1000) {
    event.context._authUser = null
    return null
  }

  try {
    const db = getDb(config.databaseUrl)
    const [row] = await db
      .select({
        id: adminUsers.id,
        fullName: adminUsers.fullName,
        email: adminUsers.email,
        role: adminUsers.role,
        isActive: adminUsers.isActive,
      })
      .from(adminUsers)
      .where(eq(adminUsers.id, userId))
      .limit(1)

    if (!row || !row.isActive) {
      event.context._authUser = null
      return null
    }

    const authUser: AuthUser = {
      id: row.id,
      fullName: row.fullName,
      email: row.email,
      role: row.role as AdminRole,
      isActive: row.isActive,
    }
    event.context._authUser = authUser
    return authUser
  } catch {
    event.context._authUser = null
    return null
  }
}

export async function requireAuth(event: H3Event): Promise<AuthUser> {
  const user = await getAuthUser(event)
  if (!user) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Authentication required. Please sign in at /admin.',
    })
  }
  return user
}

export async function requireRoles(event: H3Event, allowedRoles: AdminRole[]): Promise<AuthUser> {
  const user = await requireAuth(event)
  if (!allowedRoles.includes(user.role)) {
    throw createError({
      statusCode: 403,
      statusMessage: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
    })
  }
  return user
}
