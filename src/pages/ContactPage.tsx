import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { PageFrame } from './PortfolioConcept'
import { accessToken } from '../data/communityStore'
import { useNotes } from '../data/noteStore'
import './contact.css'

type Intent = 'Project inquiry' | 'Video call request'
const budgets = ['Under ₦250,000', '₦250,000–₦500,000', '₦500,000–₦1,000,000', '₦1,000,000+', 'Under $500', '$500–$1,500', '$1,500–$3,000', '$3,000+']
const bookingUrl = (() => {
  try {
    const url = new URL(import.meta.env.VITE_BOOKING_URL || 'https://calendar.app.google/ftoXd4LUz2NrqZBb8')
    return url.protocol === 'https:' ? url.href : ''
  } catch { return '' }
})()

function VoiceNote({ onChange, onRecordingChange }: { onChange: (blob: Blob | null) => void; onRecordingChange: (recording: boolean) => void }) {
  const recorder = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mounted = useRef(true)
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [starting, setStarting] = useState(false)
  const [preview, setPreview] = useState('')
  const [error, setError] = useState('')
  useEffect(() => { onRecordingChange(recording || starting) }, [recording, starting, onRecordingChange])
  useEffect(() => {
    if (!recording) return
    const start = Date.now()
    const interval = setInterval(() => setElapsed(Math.min(60, Math.floor((Date.now() - start) / 1000))), 250)
    return () => clearInterval(interval)
  }, [recording])
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (timer.current) clearTimeout(timer.current)
      if (recorder.current?.state === 'recording') recorder.current.stop()
      stream.current?.getTracks().forEach((track) => track.stop())
    }
  }, [])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])
  const stop = () => {
    if (timer.current) clearTimeout(timer.current)
    if (recorder.current?.state === 'recording') recorder.current.stop()
  }
  async function start() {
    if (starting || recording) return
    setError('')
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Recording is unavailable in this browser. You can type your message instead.')
      return
    }
    setStarting(true)
    try {
      const input = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!mounted.current) { input.getTracks().forEach((track) => track.stop()); return }
      stream.current = input
      const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find((item) => MediaRecorder.isTypeSupported(item))
      const capture = new MediaRecorder(input, type ? { mimeType: type } : undefined)
      const chunks: Blob[] = []
      let size = 0
      recorder.current = capture
      capture.ondataavailable = (event) => {
        if (event.data.size) { chunks.push(event.data); size += event.data.size }
        if (size >= 1800 * 1024 && capture.state === 'recording') capture.stop()
      }
      capture.onstop = () => {
        input.getTracks().forEach((track) => track.stop())
        if (timer.current) clearTimeout(timer.current)
        if (!mounted.current) return
        const blob = new Blob(chunks, { type: capture.mimeType })
        if (blob.size > 2 * 1024 * 1024 || !blob.size) {
          setError('Recording was empty or too large. Please try again.')
        } else {
          onChange(blob)
          setPreview(URL.createObjectURL(blob))
        }
        setRecording(false)
      }
      capture.onerror = () => { input.getTracks().forEach((track) => track.stop()); setRecording(false); setError('Recording failed. Please try again.') }
      capture.start(1000)
      setElapsed(0)
      setRecording(true)
      timer.current = setTimeout(stop, 60000)
    } catch {
      stream.current?.getTracks().forEach((track) => track.stop())
      setError('Microphone access was unavailable. Check your browser permissions or type your message.')
    } finally { if (mounted.current) setStarting(false) }
  }
  return <div className="contact-voice">
    <small>Up to 60 seconds. Listen back before sending.</small>
    {preview && <audio controls src={preview} />}
    {recording && <p role="status" className="contact-recording"><span /> Recording · 0:{String(elapsed).padStart(2, '0')} / 1:00</p>}
    <div className="contact-actions">
      <button type="button" className="contact-outline" disabled={starting} onClick={recording ? stop : () => void start()}>{starting ? 'Opening microphone…' : recording ? 'Stop recording' : preview ? 'Record again' : 'Start recording'}</button>
      {preview && !recording && <button type="button" className="contact-plain" onClick={() => { onChange(null); setPreview('') }}>Remove</button>}
    </div>
    {error && <p role="alert">{error}</p>}
  </div>
}

export function ContactPage() {
  const [intent, setIntent] = useState<Intent>('Project inquiry')
  const [budget, setBudget] = useState('')
  const [customBudget, setCustomBudget] = useState('')
  const [voice, setVoice] = useState<Blob | null>(null)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [recordingKey, setRecordingKey] = useState(0)
  const [recording, setRecording] = useState(false)
  const [messageMode, setMessageMode] = useState<'text' | 'voice'>('text')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (recording) return
    setError('')
    const form = new FormData(event.currentTarget)
    if (intent === 'Project inquiry' && (messageMode === 'voice' ? !voice : !String(form.get('message') || '').trim())) {
      setError(messageMode === 'voice' ? 'Record a voice note or switch to typing your message.' : 'Add a message or choose a voice note.')
      return
    }
    form.set('intent', intent)
    form.set('budget', budget === 'custom' ? customBudget : budget)
    if (voice && messageMode === 'voice') form.set('voice', voice, 'voice-note.' + (voice.type.includes('mp4') ? 'm4a' : voice.type.includes('ogg') ? 'ogg' : 'webm'))
    setBusy(true)
    try {
      const response = await fetch('/api/contact', { method: 'POST', body: form })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Unable to send your request.')
      setSent(true)
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to send your request.') }
    finally { setBusy(false) }
  }
  return <PageFrame>
    <div className="contact-page">
      <div className="concept-inner__heading">
        <span className="concept-kicker">Get in touch</span>
        <h1>Let’s talk.</h1>
        <p>Tell me about your project, request a video call, or email me directly.</p>
      </div>
      <div className="contact-layout">
        <div className="contact-side">
          <span className="concept-kicker">Direct email</span>
          <a href="mailto:fisayomiariyo@gmail.com">fisayomiariyo@gmail.com ↗</a>
          <p>Prefer a conversation? {bookingUrl ? 'Book a time for a video call.' : 'Choose a video call request and share what you’d like to discuss.'}</p>
          {bookingUrl && <a className="contact-book" href={bookingUrl} target="_blank" rel="noreferrer">Book a video call ↗</a>}
        </div>
        {sent ? <div className="contact-success" role="status">
          <h2>Request sent.</h2><p>Thanks for reaching out. I’ll reply to the email you provided.</p>
          <button type="button" className="contact-outline" onClick={() => { setSent(false); setVoice(null); setRecordingKey((key) => key + 1) }}>Send another request</button>
        </div> : <form className="contact-form" onSubmit={submit}>
          <fieldset className="contact-intents">
            <legend>What would you like?</legend>
            {(['Project inquiry', 'Video call request'] as const).map((item) => <button key={item} type="button" aria-pressed={intent === item} onClick={() => setIntent(item)}>{item === 'Video call request' && bookingUrl ? 'Ask about a call' : item}</button>)}
          </fieldset>
          <div className="contact-pair">
            <label>Your name<input name="name" autoComplete="name" maxLength={100} required /></label>
            <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
          </div>
          <label>Budget range <small>Optional</small>
            <select value={budget} onChange={(event) => setBudget(event.target.value)}>
              <option value="">Choose a range</option>
              {budgets.map((item) => <option key={item}>{item}</option>)}
              <option value="custom">Enter my own amount</option>
            </select>
          </label>
          {budget === 'custom' && <label>Your budget<input value={customBudget} onChange={(event) => setCustomBudget(event.target.value)} placeholder="Amount and currency" maxLength={100} required /></label>}
          <fieldset className="contact-composer">
            <legend>{intent === 'Video call request' ? 'What would you like to discuss?' : 'Tell me about your project'}</legend>
            <div className="contact-mode" aria-label="Message format">
              {(['text', 'voice'] as const).map((mode) => <button key={mode} type="button" disabled={recording} aria-pressed={messageMode === mode} onClick={() => setMessageMode(mode)}>{mode === 'text' ? 'Type a message' : 'Record a voice note'}</button>)}
            </div>
            <div hidden={messageMode !== 'text'}>
              <label className="contact-sr" htmlFor="contact-message">Your message</label>
              <textarea id="contact-message" name="message" rows={5} maxLength={5000} disabled={messageMode !== 'text'} placeholder={intent === 'Video call request' ? 'Include your timezone and availability if useful.' : 'Share your idea, goals and timeline…'} />
            </div>
            <div hidden={messageMode !== 'voice'}>
              <VoiceNote key={recordingKey} onChange={setVoice} onRecordingChange={setRecording} />
            </div>
          </fieldset>
          <label>Reference link <small>Optional</small><input name="referenceUrl" type="url" placeholder="https://" maxLength={1000} /></label>
          <label>Reference file <small>Optional · image or PDF, up to 1.5 MB</small>
            <input name="reference" type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={(event) => {
              if ((event.target.files?.[0]?.size || 0) > 1536 * 1024) {
                event.target.value = ''; setError('Reference files must be 1.5 MB or smaller.')
              } else setError('')
            }} />
          </label>
          <label className="contact-trap" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
          {error && <p role="alert">{error}</p>}
          <button className="concept-button" disabled={busy || recording} type="submit">{busy ? 'Sending…' : 'Send request'} →</button>
        </form>}
      </div>
    </div>
  </PageFrame>
}

type Inquiry = { id: string; name: string; email: string; intent: string; budget: string; message: string; reference_url: string; voice_path: string | null; reference_path: string | null; created_at: string }
export function StudioInbox() {
  const { authenticated, authLoading } = useNotes()
  const [items, setItems] = useState<Inquiry[]>([])
  const [error, setError] = useState('')
  const [links, setLinks] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    if (!authenticated) return
    let active = true
    void accessToken().then((token) => fetch('/api/contact', { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' }))
      .then(async (response) => {
        const result = await response.json()
        if (!response.ok) throw new Error(result.error)
        if (active) setItems(result.inquiries)
      }).catch((reason) => { if (active) setError(reason.message || 'Unable to load inbox.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [authenticated])
  async function attachment(id: string, type: string) {
    try {
      const token = await accessToken()
      const response = await fetch('/api/contact?file=' + id + '&type=' + type, { headers: { Authorization: 'Bearer ' + token } })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error)
      setLinks((previous) => ({ ...previous, [id + type]: result.url }))
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to open attachment.') }
  }
  if (authLoading) return <PageFrame><p>Loading…</p></PageFrame>
  if (!authenticated) return <PageFrame><p>Admin access required. <Link to="/studio">Sign in to studio</Link></p></PageFrame>
  return <PageFrame><div className="contact-page">
    <Link to="/studio" className="concept-text-link">← Writing studio</Link>
    <div className="concept-inner__heading"><span className="concept-kicker">Private studio</span><h1>Contact inbox</h1></div>
    {loading && <p>Loading inquiries…</p>}{error && <p role="alert">{error}</p>}
    {!loading && !error && !items.length && <p>No inquiries yet.</p>}
    <div className="contact-inbox">{items.map((item) => <article key={item.id}>
      <span className="concept-kicker">{item.intent} · {new Date(item.created_at).toLocaleDateString()}</span>
      <h2>{item.name}</h2><a href={'mailto:' + item.email}>{item.email}</a>
      {item.budget && <p>Budget: {item.budget}</p>}<p className="contact-message">{item.message}</p>
      {item.reference_url && <a href={item.reference_url} target="_blank" rel="noreferrer">Reference link ↗</a>}
      {(['voice', 'reference'] as const).filter((type) => type === 'voice' ? item.voice_path : item.reference_path).map((type) =>
        links[item.id + type] ? <a key={type} href={links[item.id + type]} target="_blank" rel="noreferrer">Open {type} ↗</a>
          : <button key={type} type="button" className="contact-outline" onClick={() => void attachment(item.id, type)}>Get {type} link</button>)}
    </article>)}</div>
  </div></PageFrame>
}
