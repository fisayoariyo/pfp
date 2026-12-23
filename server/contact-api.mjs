import { randomUUID } from 'node:crypto'
import { database } from './database.mjs'
import { hash } from './community-security.mjs'
import { authenticatedUser, isAdmin } from './supabase-auth.mjs'
import { sendEmail } from './notifications.mjs'

const bucket = 'portfolio-contact-private'
const intents = ['Project inquiry', 'Video call request']
const voiceTypes = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'audio/wav': 'wav' }
const referenceTypes = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'application/pdf': 'pdf' }
const mime = (file) => (file.type || '').split(';')[0].toLowerCase()
const textField = (form, key, max) => {
  const value = form.get(key)
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}
function matchesFile(bytes, type) {
  if (type === 'image/png') return bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
  if (type === 'image/jpeg') return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
  if (type === 'image/webp') return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
  if (type === 'application/pdf') return bytes.toString('ascii', 0, 5) === '%PDF-'
  if (type === 'audio/webm') return bytes.subarray(0, 4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3]))
  if (type === 'audio/ogg') return bytes.toString('ascii', 0, 4) === 'OggS'
  if (type === 'audio/mp4') return bytes.toString('ascii', 4, 8) === 'ftyp'
  if (type === 'audio/wav') return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WAVE'
  if (type === 'audio/mpeg') return bytes.toString('ascii', 0, 3) === 'ID3' || (bytes[0] === 255 && (bytes[1] & 0xe0) === 0xe0)
  return false
}
async function storage(env, path, options = {}) {
  const response = await fetch(env.SUPABASE_URL.replace(/\/$/, '') + '/storage/v1/' + path, {
    ...options, headers: { apikey: env.SUPABASE_SECRET_KEY, ...options.headers },
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw new Error('Storage request failed')
  return response
}

export async function handleContactRequest(req, res, { env = process.env } = {}) {
  const send = (status, data) => {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.end(JSON.stringify(data))
  }
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return send(503, { error: 'Contact service is not configured. Please email me directly.' })
  try {
    const url = new URL(req.url || '/', 'http://localhost')
    if (req.method === 'GET') {
      const user = await authenticatedUser(req, env)
      if (!user || !await isAdmin(user, env)) return send(403, { error: 'Admin access required.' })
      if (url.searchParams.has('file')) {
        const id = url.searchParams.get('file')
        const type = url.searchParams.get('type')
        if (!/^[0-9a-f-]{36}$/i.test(id || '') || !['voice', 'reference'].includes(type)) return send(400, { error: 'Invalid attachment.' })
        const rows = await database(env, 'portfolio_inquiries?id=eq.' + id + '&select=voice_path,reference_path')
        const path = rows[0]?.[type + '_path']
        if (!path) return send(404, { error: 'Attachment not found.' })
        const response = await storage(env, 'object/sign/' + bucket + '/' + path, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 300 }),
        })
        const result = await response.json()
        return send(200, { url: env.SUPABASE_URL.replace(/\/$/, '') + '/storage/v1' + result.signedURL })
      }
      const inquiries = await database(env, 'portfolio_inquiries?select=id,name,email,intent,budget,message,reference_url,voice_path,reference_path,reference_name,created_at&order=created_at.desc&limit=100')
      return send(200, { inquiries })
    }
    if (req.method !== 'POST') return send(405, { error: 'Method not allowed.' })
    const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim()
    const count = await database(env, 'rpc/consume_portfolio_limit', {
      method: 'POST', body: JSON.stringify({ p_key: hash('contact:' + ip), p_seconds: 3600 }),
    })
    if (count > 10) return send(429, { error: 'Please try again later.' })
    const contentType = req.headers['content-type'] || ''
    if (!contentType.startsWith('multipart/form-data')) return send(400, { error: 'Invalid form.' })
    const chunks = []
    let size = 0
    const add = (chunk) => {
      const bytes = Buffer.from(chunk)
      size += bytes.length
      if (size > 4 * 1024 * 1024) throw new RangeError('Form too large')
      chunks.push(bytes)
    }
    try {
      if (req.body !== undefined) add(req.body)
      else for await (const chunk of req) add(chunk)
    } catch { return send(413, { error: 'Attachments are too large.' }) }
    let form
    try {
      form = await new Request('http://localhost/contact', {
        method: 'POST', headers: { 'Content-Type': contentType }, body: Buffer.concat(chunks),
      }).formData()
    } catch { return send(400, { error: 'Invalid form.' }) }
    if (textField(form, 'website', 200)) return send(200, { ok: true })
    const name = textField(form, 'name', 100)
    const email = textField(form, 'email', 254).toLowerCase()
    const intent = textField(form, 'intent', 50)
    const budget = textField(form, 'budget', 100)
    const message = textField(form, 'message', 5000)
    const referenceUrl = textField(form, 'referenceUrl', 1000)
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !intents.includes(intent)) {
      return send(400, { error: 'Add your name, valid email and request type.' })
    }
    if (referenceUrl) {
      try {
        const link = new URL(referenceUrl)
        if (!['http:', 'https:'].includes(link.protocol)) throw new Error()
      } catch { return send(400, { error: 'Use a valid http or https reference link.' }) }
    }
    const id = randomUUID()
    const uploads = []
    for (const [field, types, max] of [['voice', voiceTypes, 2 * 1024 * 1024], ['reference', referenceTypes, 1536 * 1024]]) {
      const file = form.get(field)
      if (!file || typeof file === 'string' || !file.size) continue
      const type = mime(file)
      if (!types[type] || file.size > max) return send(400, { error: 'Unsupported or oversized attachment.' })
      const bytes = Buffer.from(await file.arrayBuffer())
      if (!matchesFile(bytes, type)) return send(400, { error: 'Invalid attachment format.' })
      uploads.push({ field, bytes, type, path: id + '/' + field + '.' + types[type], name: file.name })
    }
    if (!message && !uploads.some((item) => item.field === 'voice') && intent === 'Project inquiry') {
      return send(400, { error: 'Add a message or voice note about your project.' })
    }
    const uploaded = []
    try {
      for (const file of uploads) {
        await storage(env, 'object/' + bucket + '/' + file.path, {
          method: 'POST', headers: { 'Content-Type': file.type }, body: file.bytes,
        })
        uploaded.push(file)
      }
      const voice = uploaded.find((file) => file.field === 'voice')
      const reference = uploaded.find((file) => file.field === 'reference')
      await database(env, 'portfolio_inquiries', { method: 'POST', body: JSON.stringify({
        id, name, email, intent, budget, message, reference_url: referenceUrl,
        voice_path: voice?.path || null, reference_path: reference?.path || null,
        reference_name: reference?.name?.slice(0, 150) || null,
      }) })
    } catch (error) {
      if (uploaded.length) await storage(env, 'object/' + bucket, {
        method: 'DELETE', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefixes: uploaded.map((file) => file.path) }),
      }).catch(() => {})
      throw error
    }
    if (env.RESEND_API_KEY && env.EMAIL_FROM) {
      await sendEmail(env, env.CONTACT_EMAIL || 'fisayomiariyo@gmail.com', 'New portfolio inquiry',
        'A new ' + intent + ' from ' + name + ' (' + email + ').\nOpen your studio inbox to review it: ' +
        (env.SITE_URL || '') + '/studio/inbox').catch(() => {})
    }
    return send(200, { ok: true })
  } catch { return send(500, { error: 'Unable to save your request. Please try again or email me.' }) }
}
