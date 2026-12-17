import { database } from './database.mjs'
import { signToken } from './community-security.mjs'

export async function sendEmail(env, to, subject, text, idempotencyKey) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) throw new Error('Email delivery is not configured')
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + env.RESEND_API_KEY,
      'Content-Type': 'application/json',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, text }),
    signal: AbortSignal.timeout(10000),
  })
  if (!response.ok) throw new Error('Email delivery failed')
}

export async function sendVerification(env, config, user) {
  const token = signToken(user.id, 'verify', config.secret, 86400)
  const link = config.site + '/account/verify?token=' + encodeURIComponent(token)
  if (config.development && !env.RESEND_API_KEY) return { developmentLink: link }
  await sendEmail(env, user.email, 'Confirm your email', 'Confirm your portfolio account: ' + link)
  return {}
}

// Production jobs are claimed atomically in Postgres. Failed jobs are retried by cron.
export async function deliverNotifications(env, config, limit = 20) {
  if (config.development || !env.RESEND_API_KEY || !env.EMAIL_FROM) return { processed: 0 }
  const jobs = await database(env, 'rpc/claim_auth_portfolio_notifications', {
    method: 'POST', body: JSON.stringify({ p_limit: limit }),
  })
  async function deliver(job) {
    try {
      const users = await database(env, 'portfolio_profiles?user_id=eq.' + encodeURIComponent(job.user_id) + '&select=email,subscribed')
      const user = users[0]
      if (user?.subscribed) {
        const notes = await database(env, 'portfolio_notes?slug=eq.' + encodeURIComponent(job.slug) + '&select=published')
        const note = notes[0]?.published
        if (note) {
          const unsubscribe = signToken(job.user_id, 'unsubscribe', config.secret, 315360000)
          const text = 'A new ' + (note.kind === 'poem' ? 'poem' : 'post') + ' from Fisayo Ariyo: ' + note.title +
            '\n\nRead it: ' + config.site + '/notes/' + encodeURIComponent(job.slug) +
            '\n\nUnsubscribe: ' + config.site + '/account/unsubscribe?token=' + encodeURIComponent(unsubscribe)
          await sendEmail(env, user.email, 'New writing: ' + note.title.replace(/[\r\n]/g, ' '), text, 'portfolio-note-' + job.id)
        }
      }
      await database(env, 'portfolio_auth_notification_jobs?id=eq.' + encodeURIComponent(job.id), {
        method: 'PATCH', body: JSON.stringify({ status: 'done', lease_until: null }),
      })
    } catch {
      await database(env, 'portfolio_auth_notification_jobs?id=eq.' + encodeURIComponent(job.id), {
        method: 'PATCH', body: JSON.stringify({ status: 'pending', lease_until: null, next_attempt_at: new Date(Date.now() + 3600000).toISOString() }),
      }).catch(() => {})
    }
  }
  const queue = [...(jobs || [])]
  await Promise.all(Array.from({ length: Math.min(3, queue.length) }, async () => {
    while (queue.length) await deliver(queue.shift())
  }))
  return { processed: jobs?.length || 0 }
}
