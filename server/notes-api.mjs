import { createHash, timingSafeEqual } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const localDir = resolve('.data')
const localFile = resolve(localDir, 'notes.json')
let writes = Promise.resolve()
const fields = 'slug,published,draft,updated_at'
const digest = (value) => createHash('sha256').update(value).digest()

function authorized(header, password) {
  if (!password || typeof header !== 'string' || !header.startsWith('Bearer ')) return false
  return timingSafeEqual(digest(header.slice(7)), digest(password))
}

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
  const password = env.NOTES_EDITOR_PASSWORD || (development ? 'local-editor' : '')
  const useLocal = development && !env.SUPABASE_URL && !env.SUPABASE_SECRET_KEY
  if (!development && (!password || password.length < 16)) {
    return send(503, { error: 'Notes editor is not configured.' })
  }
  if (!useLocal && (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY)) {
    return send(503, { error: 'Notes database is not configured.' })
  }
  const manage = url.searchParams.get('manage') === '1'
  const needsAuth = manage || req.method !== 'GET'
  const remote = req.socket?.remoteAddress || ''
  const loopback = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remote)
  if (needsAuth && ((!env.NOTES_EDITOR_PASSWORD && development && !loopback) || !authorized(req.headers.authorization, password))) {
    return send(401, { error: 'Editor sign-in required.' })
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
    return send(200, { ok: true })
  } catch {
    return send(500, { error: 'Unable to access notes. Please try again.' })
  }
}
