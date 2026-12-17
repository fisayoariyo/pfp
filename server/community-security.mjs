import { createHash, createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCallback)
export const hash = (value) => createHash('sha256').update(value).digest('hex')

export async function passwordHash(password) {
  const salt = randomBytes(16).toString('hex')
  const derived = await scrypt(password, salt, 64)
  return salt + ':' + derived.toString('hex')
}
export async function checkPassword(password, stored) {
  try {
    const [salt, value] = stored.split(':')
    const derived = await scrypt(password, salt, 64)
    const expected = Buffer.from(value, 'hex')
    return derived.length === expected.length && timingSafeEqual(derived, expected)
  } catch { return false }
}
function signature(value, secret) {
  return createHmac('sha256', secret).update(value).digest('base64url')
}
export function signToken(id, purpose, secret, seconds) {
  const payload = Buffer.from(JSON.stringify({ id, purpose, exp: Math.floor(Date.now() / 1000) + seconds })).toString('base64url')
  return payload + '.' + signature(payload, secret)
}
export function verifyToken(token, purpose, secret) {
  if (!token || !secret) return null
  try {
    const [payload, supplied, extra] = token.split('.')
    if (!payload || !supplied || extra) return null
    const actual = Buffer.from(supplied)
    const expected = Buffer.from(signature(payload, secret))
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString())
    return data.purpose === purpose && data.exp > Date.now() / 1000 && typeof data.id === 'string' ? data.id : null
  } catch { return null }
}
export function communityConfig(env, development) {
  const secret = env.COMMUNITY_SECRET || (development ? 'development-only-community-secret-change-me' : '')
  const site = env.SITE_URL || (development ? 'http://localhost:5173' : '')
  try {
    const url = new URL(site)
    if (secret.length < 32 || (!development && url.protocol !== 'https:')) return null
    return { secret, site: url.origin, development }
  } catch { return null }
}
