import test from 'node:test'
import assert from 'node:assert/strict'
import { handleContactRequest } from './contact-api.mjs'

const env = { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SECRET_KEY: 'test' }

async function submit(fields) {
  const form = new FormData()
  for (const [key, value] of Object.entries(fields)) form.set(key, value)
  const request = new Request('http://localhost/api/contact', { method: 'POST', body: form })
  const req = { method: 'POST', url: '/api/contact', headers: { 'content-type': request.headers.get('content-type') }, body: Buffer.from(await request.arrayBuffer()) }
  const res = { statusCode: 0, setHeader() {}, end(body) { this.body = JSON.parse(body) } }
  await handleContactRequest(req, res, { env })
  return res
}

test('contact validates and saves requests privately', async () => {
  const original = globalThis.fetch
  const saved = []
  globalThis.fetch = async (url, options) => {
    if (url.includes('consume_portfolio_limit')) return Response.json(1)
    if (url.includes('/portfolio_inquiries')) {
      saved.push(JSON.parse(options.body))
      return new Response(null, { status: 201 })
    }
    throw new Error('Unexpected request')
  }
  try {
    const base = { name: 'Reader', email: 'reader@example.com', intent: 'Project inquiry', message: 'A website', budget: '₦500,000' }
    assert.equal((await submit(base)).statusCode, 200)
    assert.equal(saved[0].email, base.email)
    assert.equal(saved[0].budget, base.budget)
    assert.equal((await submit({ ...base, referenceUrl: 'javascript:alert(1)' })).statusCode, 400)
    assert.equal((await submit({ ...base, message: '' })).statusCode, 400)
    assert.equal((await submit({ ...base, reference: new File(['bad'], 'bad.png', { type: 'image/png' }) })).statusCode, 400)
    assert.equal(saved.length, 1)
    const req = { method: 'GET', url: '/api/contact', headers: {} }
    const res = { setHeader() {}, end() {} }
    await handleContactRequest(req, res, { env })
    assert.equal(res.statusCode, 403)
  } finally { globalThis.fetch = original }
})
