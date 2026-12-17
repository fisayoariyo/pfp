import test from 'node:test'
import assert from 'node:assert/strict'
import { handleNotesRequest } from './notes-api.mjs'
import { handleCommunityRequest } from './community-api.mjs'

test('Supabase identity controls publishing and moderation', async (t) => {
  const env = { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SECRET_KEY: 'server-secret',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test' }
  const profiles = [{ user_id: 'reader', name: 'Reader', email: 'reader@example.com', subscribed: false },
    { user_id: 'admin', name: 'Admin', email: 'admin@example.com', subscribed: false }]
  let saves = 0
  let note = { published: { title: 'Test' }, draft: null }
  t.mock.method(globalThis, 'fetch', async (input, options = {}) => {
    const url = new URL(input)
    const json = (value) => new Response(JSON.stringify(value), { status: 200 })
    if (url.pathname === '/auth/v1/user') {
      const id = options.headers.Authorization?.replace('Bearer ', '')
      if (!['admin', 'reader'].includes(id)) return new Response('', { status: 401 })
      return json({ id, email: id + '@example.com', email_confirmed_at: '2026-01-01' })
    }
    if (url.pathname.endsWith('/portfolio_admins')) return json(url.searchParams.get('user_id') === 'eq.admin' ? [{ user_id: 'admin' }] : [])
    if (url.pathname.endsWith('/portfolio_profiles')) return json(profiles.filter((p) => 'eq.' + p.user_id === url.searchParams.get('user_id')))
    if (url.pathname.endsWith('/consume_portfolio_limit')) return json(1)
    if (url.pathname.endsWith('/save_portfolio_note')) { saves++; return new Response(null, { status: 204 }) }
    if (url.pathname.endsWith('/portfolio_notes')) {
      if (options.method === 'PATCH') {
        note = { ...note, ...JSON.parse(options.body) }
        return new Response(null, { status: 204 })
      }
      return json([note])
    }
    if (url.pathname.endsWith('/portfolio_auth_comments')) return new Response(null, { status: 204 })
    return json([])
  })
  async function call(handler, method, url, body, token) {
    let result
    const req = { method, url, body, headers: token ? { authorization: 'Bearer ' + token } : {} }
    const res = { statusCode: 0, setHeader() {}, end(value) { result = JSON.parse(value) } }
    await handler(req, res, { env })
    return { status: res.statusCode, result }
  }
  const piece = { slug: 'test-poem', title: 'Test', kind: 'poem', year: '2026', excerpt: '', body: ['A line'] }
  assert.equal((await call(handleNotesRequest, 'POST', '/api/notes', { piece, publish: true })).status, 401)
  assert.equal((await call(handleNotesRequest, 'POST', '/api/notes', { piece, publish: true }, 'reader')).status, 403)
  assert.equal((await call(handleNotesRequest, 'POST', '/api/notes', { piece, publish: true }, 'admin')).status, 200)
  assert.equal(saves, 1)
  const remove = { action: 'unpublish', slug: 'test-poem' }
  assert.equal((await call(handleNotesRequest, 'POST', '/api/notes', remove, 'reader')).status, 403)
  assert.equal((await call(handleNotesRequest, 'POST', '/api/notes', remove, 'admin')).status, 200)
  assert.equal(note.published, null)
  assert.equal(note.draft.title, 'Test')
  assert.equal((await call(handleCommunityRequest, 'GET', '/api/community', undefined, 'reader')).result.user.admin, false)
  assert.equal((await call(handleCommunityRequest, 'GET', '/api/community', undefined, 'admin')).result.user.admin, true)
  const hide = { action: 'hide-comment', id: '00000000-0000-0000-0000-000000000001' }
  assert.equal((await call(handleCommunityRequest, 'POST', '/api/community', hide, 'reader')).status, 403)
  assert.equal((await call(handleCommunityRequest, 'POST', '/api/community', hide, 'admin')).status, 200)
  env.SUPABASE_PUBLISHABLE_KEY = 'sb_secret_do_not_expose'
  assert.equal((await call(handleCommunityRequest, 'GET', '/api/community?config=1')).status, 503)
})
