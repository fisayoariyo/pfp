import { randomUUID } from 'node:crypto'
import { database } from './database.mjs'
import { authenticatedUser, isAdmin } from './supabase-auth.mjs'
import { verifyToken } from './community-security.mjs'

const slugValid = (value) => typeof value === 'string' && value.length <= 120 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
const uuidValid = (value) => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)

function isPublicKey(key) {
  if (typeof key !== 'string') return false
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true
  // Legacy Supabase anon keys are JWTs. Never return service_role keys.
  try {
    const parts = key.split('.')
    return parts.length === 3 && JSON.parse(Buffer.from(parts[1], 'base64url').toString()).role === 'anon'
  } catch { return false }
}

async function profile(env, user) {
  const path = 'portfolio_profiles?user_id=eq.' + encodeURIComponent(user.id)
  let rows = await database(env, path)
  if (!rows.length) {
    const rawName = user.user_metadata?.display_name || user.email.split('@')[0]
    const name = String(rawName).trim().slice(0, 60) || 'Reader'
    await database(env, 'portfolio_profiles?on_conflict=user_id', {
      method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates' },
      body: JSON.stringify({ user_id: user.id, name, email: user.email, subscribed: user.user_metadata?.newsletter_opt_in === true }),
    })
    rows = await database(env, path)
  }
  return rows[0]
}

export async function handleCommunityRequest(req, res, { env = process.env } = {}) {
  const send = (status, data) => {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.end(JSON.stringify(data))
  }
  const url = new URL(req.url || '/', 'http://localhost')
  if (req.method === 'GET' && url.searchParams.has('config')) {
    if (!env.SUPABASE_URL) return send(503, { error: 'SUPABASE_URL is missing on the server.' })
    if (!isPublicKey(env.SUPABASE_PUBLISHABLE_KEY)) {
      return send(503, { error: 'SUPABASE_PUBLISHABLE_KEY is missing or is not a publishable/anon key.' })
    }
    return send(200, { url: env.SUPABASE_URL, key: env.SUPABASE_PUBLISHABLE_KEY })
  }
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return send(503, { error: 'Supabase is not configured.' })
  try {
    let body = req.body
    if (req.method === 'POST') {
      if (body === undefined) {
        let raw = ''
        for await (const chunk of req) {
          raw += chunk.toString()
          if (Buffer.byteLength(raw) > 16000) return send(413, { error: 'Request too large.' })
        }
        body = raw
      }
      if (typeof body === 'string') {
        try { body = JSON.parse(body) } catch { return send(400, { error: 'Invalid request.' }) }
      }
    }
    if (req.method === 'POST' && body?.action === 'unsubscribe') {
      const id = verifyToken(body.token, 'unsubscribe', env.COMMUNITY_SECRET)
      if (!uuidValid(id)) return send(400, { error: 'This link is invalid or expired.' })
      await database(env, 'portfolio_profiles?user_id=eq.' + id, {
        method: 'PATCH', body: JSON.stringify({ subscribed: false }),
      })
      return send(200, { ok: true })
    }
    if (req.method === 'GET' && url.searchParams.has('comments')) {
      const slug = url.searchParams.get('comments')
      if (!slugValid(slug)) return send(400, { error: 'Invalid note.' })
      const notes = await database(env, 'portfolio_notes?slug=eq.' + encodeURIComponent(slug) + '&select=published')
      if (!notes[0]?.published) return send(404, { error: 'Note not found.' })
      const comments = await database(env, 'portfolio_auth_comments?' + new URLSearchParams({
        slug: 'eq.' + slug, hidden: 'eq.false', select: 'id,name,body,created_at,parent_id', order: 'created_at.asc', limit: '200',
      }))
      return send(200, { comments })
    }
    const user = await authenticatedUser(req, env)
    if (!user) return send(401, { error: 'Sign in with a confirmed email.' })
    const reader = await profile(env, user)
    const admin = await isAdmin(user, env)
    const publicUser = { id: user.id, email: user.email, name: reader.name, subscribed: reader.subscribed, admin }
    if (req.method === 'GET') return send(200, { user: publicUser })
    if (req.method !== 'POST') return send(405, { error: 'Method not allowed.' })
    if (body?.action === 'subscribe' && typeof body.subscribed === 'boolean') {
      await database(env, 'portfolio_profiles?user_id=eq.' + encodeURIComponent(user.id), {
        method: 'PATCH', body: JSON.stringify({ subscribed: body.subscribed, email: user.email }),
      })
      return send(200, { user: { ...publicUser, subscribed: body.subscribed } })
    }
    if (body?.action === 'hide-comment') {
      if (!admin) return send(403, { error: 'Admin access required.' })
      if (!uuidValid(body.id)) return send(400, { error: 'Invalid comment.' })
      await database(env, 'portfolio_auth_comments?' + new URLSearchParams({ or: '(id.eq.' + body.id + ',parent_id.eq.' + body.id + ')' }), {
        method: 'PATCH', body: JSON.stringify({ hidden: true }),
      })
      return send(200, { ok: true })
    }
    if (body?.action === 'comment') {
      if (!slugValid(body.slug) || typeof body.body !== 'string' || !body.body.trim() || body.body.length > 2000) {
        return send(400, { error: 'Write a comment of up to 2,000 characters.' })
      }
      const count = await database(env, 'rpc/consume_portfolio_limit', {
        method: 'POST', body: JSON.stringify({ p_key: 'comment:' + user.id, p_seconds: 60 }),
      })
      if (count > 8) return send(429, { error: 'Please wait before commenting again.' })
      const notes = await database(env, 'portfolio_notes?slug=eq.' + encodeURIComponent(body.slug) + '&select=published')
      if (!notes[0]?.published) return send(404, { error: 'Note not found.' })
      let parent = null
      if (body.parentId) {
        if (!uuidValid(body.parentId)) return send(400, { error: 'Invalid reply.' })
        const rows = await database(env, 'portfolio_auth_comments?id=eq.' + body.parentId)
        if (!rows[0] || rows[0].hidden || rows[0].slug !== body.slug || rows[0].parent_id) return send(400, { error: 'Invalid reply.' })
        parent = rows[0].id
      }
      const comment = { id: randomUUID(), user_id: user.id, slug: body.slug, name: reader.name,
        body: body.body.trim(), parent_id: parent, hidden: false, created_at: new Date().toISOString() }
      await database(env, 'portfolio_auth_comments', { method: 'POST', body: JSON.stringify(comment) })
      const { id, name, created_at, parent_id } = comment
      return send(200, { comment: { id, name, body: comment.body, created_at, parent_id } })
    }
    return send(400, { error: 'Unknown action.' })
  } catch {
    return send(500, { error: 'Unable to complete the request. Please try again.' })
  }
}
