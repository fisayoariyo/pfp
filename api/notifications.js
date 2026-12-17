import { timingSafeEqual, createHash } from 'node:crypto'
import { communityConfig } from '../server/community-security.mjs'
import { deliverNotifications } from '../server/notifications.mjs'

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  const digest = (value) => createHash('sha256').update(value).digest()
  if (req.method !== 'GET' || !process.env.CRON_SECRET ||
    !timingSafeEqual(digest(req.headers.authorization || ''), digest('Bearer ' + process.env.CRON_SECRET))) {
    res.statusCode = 401
    return res.end('Unauthorized')
  }
  const config = communityConfig(process.env, false)
  if (!config || !process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY ||
    !process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    res.statusCode = 503
    return res.end('Notifications are not configured')
  }
  try {
    const result = await deliverNotifications(process.env, config)
    res.setHeader('Content-Type', 'application/json')
    return res.end(JSON.stringify(result))
  } catch {
    res.statusCode = 500
    return res.end('Notification processing failed')
  }
}
