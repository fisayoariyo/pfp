import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, copyFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

test('drafts stay private and publishing makes a note public', async (t) => {
  const root = process.cwd()
  const moduleUrl = pathToFileURL(resolve('server/notes-api.mjs')).href
  const directory = await mkdtemp(join(tmpdir(), 'portfolio-notes-test-'))
  t.after(async () => {
    process.chdir(root)
    await rm(directory, { recursive: true, force: true })
  })
  await mkdir(join(directory, 'server'))
  await copyFile(resolve('server/notes-seed.json'), join(directory, 'server/notes-seed.json'))
  process.chdir(directory)
  const { handleNotesRequest } = await import(moduleUrl)

  async function call(method, url, body, password) {
    const req = {
      method, url, body,
      headers: password ? { authorization: 'Bearer ' + password } : {},
      socket: { remoteAddress: '127.0.0.1' },
    }
    let result
    const res = {
      statusCode: 0,
      setHeader() {},
      end(value) { result = JSON.parse(value) },
    }
    await handleNotesRequest(req, res, { development: true, env: {} })
    return { status: res.statusCode, result }
  }

  const piece = { slug: 'test-poem', title: 'Test poem', kind: 'poem', year: '2026', excerpt: '', body: ['A line'] }
  assert.equal((await call('GET', '/api/notes?manage=1')).status, 401)
  assert.equal((await call('POST', '/api/notes', { piece, publish: true })).status, 401)
  assert.equal((await call('POST', '/api/notes', { piece, publish: false }, 'local-editor')).status, 200)
  assert.equal((await call('GET', '/api/notes')).result.notes.some((note) => note.slug === piece.slug), false)
  assert.equal((await call('GET', '/api/notes?manage=1', undefined, 'local-editor')).result.notes.some((note) => note.slug === piece.slug), true)
  assert.equal((await call('POST', '/api/notes', { piece, publish: true }, 'local-editor')).status, 200)
  assert.equal((await call('GET', '/api/notes')).result.notes.some((note) => note.slug === piece.slug), true)
  await call('POST', '/api/notes', { piece: { ...piece, title: 'Unpublished revision' }, publish: false }, 'local-editor')
  assert.equal((await call('GET', '/api/notes')).result.notes.find((note) => note.slug === piece.slug).published.title, 'Test poem')
})
