import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { communityConfig, hash } from './community-security.mjs'
import { deliverNotifications } from './notifications.mjs'
import { authenticatedUser, isAdmin } from './supabase-auth.mjs'

const localDir = resolve('.data')
const localFile = resolve(localDir, 'notes.json')
let writes = Promise.resolve()
const fields = 'slug,published,draft,updated_at'

function validPiece(piece) {
  return piece && typeof piece === 'object' &&
    typeof piece.slug === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(piece.slug) && piece.slug.length <= 120 &&
    typeof piece.title === 'string' && piece.title.trim().length > 0 && piece.title.length <= 200 &&
    ['poem', 'prose'].includes(piece.kind) &&
    typeof piece.year === 'string' && /^\d{4}$/.test(piece.year) &&
    typeof piece.excerpt === 'string' && piece.excerpt.length <= 500 &&
    Array.isArray(piece.body) && piece.body.length > 0 && piece.body.length <= 2000 &&
    piece.body.every((line) => typeof line === 'string') && piece.body.join('\n').trim().length > 0 &&
    piece.body.join('\n').length <= 100000
}

async function localRows() {
  try { return JSON.parse(await readFile(localFile, 'utf8')) } catch (error) {
    if (error.code !== 'ENOENT') throw error
    return JSON.parse(await readFile(resolve('server/notes-seed.json'), 'utf8'))
  }
}

async function localSave(piece, publish) {
  const operation = writes.then(async () => {
    const rows = await localRows()
    const index = rows.findIndex((row) => row.slug === piece.slug)
    const old = index < 0 ? { slug: piece.slug, published: null, draft: null } : rows[index]
    const row = { ...old, ...(publish ? { published: piece, draft: null } : { draft: piece }), updated_at: new Date().toISOString() }
    if (index < 0) rows.push(row)
    else rows[index] = row
    await mkdir(localDir, { recursive: true })
    const temporary = localFile + '.tmp'
    await writeFile(temporary, JSON.stringify(rows, null, 2), 'utf8')
    await rename(temporary, localFile)
  })
  writes = operation.catch(() => {})
  await operation
}

async function database(env, path, options = {}) {
  const response = await fetch(env.SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/' + path, {
    ...options,
    headers: { apikey: env.SUPABASE_SECRET_KEY, 'Content-Type': 'application/json', ...options.headers },
  })
  if (!response.ok) throw new Error('Database request failed')
  const content = await response.text()
  return content ? JSON.parse(content) : null
}

export async function handleNotesRequest(req, res, { development = false, env = process.env } = {}) {
  const send = (status, data) => {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.end(JSON.stringify(data))
  }
  const url = new URL(req.url || '/', 'http://localhost')
  const useLocal = development && !env.SUPABASE_URL && !env.SUPABASE_SECRET_KEY
  if (!useLocal && (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY)) {
    return send(503, { error: 'Notes database is not configured.' })
  }
  const manage = url.searchParams.get('manage') === '1'
  const needsAuth = manage || req.method !== 'GET'
  if (needsAuth && !development) {
    try {
      const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim()
      const count = await database(env, 'rpc/consume_portfolio_limit', {
        method: 'POST', body: JSON.stringify({ p_key: hash('editor:' + ip), p_seconds: 900 }),
      })
      if (count > 120) return send(429, { error: 'Too many editor requests. Please try again later.' })
    } catch {
      return send(503, { error: 'Editor rate limiting is not configured.' })
    }
  }
  if (needsAuth) {
    const user = await authenticatedUser(req, env)
    if (!user) return send(401, { error: 'Sign in with your Supabase account.' })
    try {
      if (!await isAdmin(user, env)) return send(403, { error: 'Admin access required.' })
    } catch {
      return send(503, { error: 'Admin access is not configured.' })
    }
  }
  try {
    if (req.method === 'GET') {
      const rows = useLocal
        ? await localRows()
        : await database(env, 'portfolio_notes?select=' + fields + '&order=updated_at.desc' + (manage ? '' : '&published=not.is.null'))
      return send(200, { notes: manage ? rows : rows.filter((row) => row.published).map((row) => ({ slug: row.slug, published: row.published, updated_at: row.updated_at })) })
    }
    if (req.method !== 'POST') return send(405, { error: 'Method not allowed.' })
    let body = req.body
    if (body === undefined) {
      let raw = ''
      for await (const chunk of req) {
        raw += chunk.toString()
        if (Buffer.byteLength(raw) > 150000) return send(413, { error: 'Note is too large.' })
      }
      body = raw
    }
    if (typeof body === 'string') {
      try { body = JSON.parse(body) } catch { return send(400, { error: 'Invalid JSON.' }) }
    }
    if (body?.action === 'unpublish') {
      const slug = body.slug
      if (typeof slug !== 'string' || slug.length > 120 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        return send(400, { error: 'Invalid note.' })
      }
      if (useLocal) return send(503, { error: 'Admin database is not configured.' })
      const rows = await database(env, 'portfolio_notes?slug=eq.' + encodeURIComponent(slug) + '&select=published,draft')
      if (!rows[0]?.published) return send(404, { error: 'Published note not found.' })
      await database(env, 'portfolio_notes?slug=eq.' + encodeURIComponent(slug), {
        method: 'PATCH',
        body: JSON.stringify({ published: null, draft: rows[0].draft || rows[0].published, updated_at: new Date().toISOString() }),
      })
      return send(200, { ok: true })
    }
    if (!body || !validPiece(body.piece) || typeof body.publish !== 'boolean') {
      return send(400, { error: 'Invalid note fields.' })
    }
    const { slug, title, kind, year, excerpt, body: lines } = body.piece
    const piece = { slug, title: title.trim(), kind, year, excerpt, body: lines }
    if (useLocal) await localSave(piece, body.publish)
    else await database(env, 'rpc/save_portfolio_note', {
      method: 'POST',
      body: JSON.stringify({ p_slug: slug, p_piece: piece, p_publish: body.publish }),
    })
    if (body.publish && !development) {
      const config = communityConfig(env, false)
      if (config) {
        try { await deliverNotifications(env, config, 3) } catch { /* The scheduled worker retries queued jobs. */ }
      }
    }
    return send(200, { ok: true })
  } catch {
    return send(500, { error: 'Unable to access notes. Please try again.' })
  }
}
