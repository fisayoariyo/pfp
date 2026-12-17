import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { communityRequest, readerLogout, useReader } from '../data/communityStore'
import { PageFrame } from './PortfolioConcept'

function safeNext(value: string | null) {
  return value && /^\/notes\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ? value : '/notes'
}

export function ReaderAccount() {
  const reader = useReader()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [subscribed, setSubscribed] = useState(false)
  const [message, setMessage] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  async function run(action: string, data: Record<string, unknown>) {
    setBusy(true)
    setMessage('')
    try {
      const result = await communityRequest(action, data)
      if (action === 'login' && params.has('next')) navigate(safeNext(params.get('next')))
      else if (action === 'login') setMessage('Signed in.')
      else {
        setMessage(result.message || 'Preferences saved.')
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Request failed.') }
    finally { setBusy(false) }
  }
  return (
    <PageFrame>
      <div className="community-account">
        <span className="concept-kicker">Reader community</span>
        <h1>{reader ? 'Your account' : mode === 'signup' ? 'Join the conversation' : mode === 'forgot' ? 'Reset password' : 'Reader sign in'}</h1>
        {reader ? <>
          <p>Signed in as {reader.name} · {reader.email}</p>
          <div className="community-form">
            <label className="community-check"><input type="checkbox" checked={reader.subscribed} disabled={busy}
              onChange={(event) => void run('subscribe', { subscribed: event.target.checked })} /> Email me when new poems or posts are published</label>
            <button className="concept-text-link" type="button" onClick={() => { readerLogout(); setMessage('Signed out.') }}>Sign out</button>
            {reader.admin && <Link className="concept-text-link" to="/studio">Open writing studio →</Link>}
            <button className="concept-text-link" type="button" onClick={() => setChangingPassword(!changingPassword)}>Set or change password</button>
            {changingPassword && <form className="community-form" onSubmit={async (event) => {
              event.preventDefault()
              await run('reset', { password })
              setChangingPassword(false)
              setPassword('')
            }}>
              <label>New password<input type="password" autoComplete="new-password" minLength={12} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
              <button className="concept-button" disabled={busy}>Save password</button>
            </form>}
          </div>
        </> : <>
          <p>Join discussions and choose whether to receive new writing by email.</p>
          <form className="community-form" onSubmit={(event) => {
            event.preventDefault()
            void run(mode, { name, email, password, subscribed })
          }}>
            {mode === 'signup' && <label>Display name<input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={60} required /></label>}
            <label>Email<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
            {mode !== 'forgot' && <label>Password<input type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} minLength={mode === 'signup' ? 12 : undefined} maxLength={128} required /></label>}
            {mode === 'signup' && <label className="community-check"><input type="checkbox" checked={subscribed} onChange={(event) => setSubscribed(event.target.checked)} /> Email me when new poems or posts are published</label>}
            <button className="concept-button" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Sign in'}</button>
          </form>
          <div className="community-switch">
            {(['login', 'signup', 'forgot'] as const).filter((item) => item !== mode).map((item) =>
              <button key={item} type="button" className="concept-text-link" onClick={() => { setMode(item); setMessage('') }}>
                {item === 'login' ? 'Sign in' : item === 'signup' ? 'Create account' : 'Forgot password?'}
              </button>)}
            {mode === 'login' && <button type="button" className="concept-text-link" disabled={busy || !email} onClick={() => void run('resend', { email })}>Resend confirmation</button>}
          </div>
        </>}
        {message && <p role="status">{message}</p>}
      </div>
    </PageFrame>
  )
}

export function AccountAction({ action }: { action: 'verify' | 'unsubscribe' | 'reset' }) {
  const [params] = useSearchParams()
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const title = action === 'verify' ? 'Confirm your email' : action === 'unsubscribe' ? 'Unsubscribe' : 'Set a new password'
  return <PageFrame><div className="community-account">
    <span className="concept-kicker">Reader community</span><h1>{title}</h1>
    {!done && <form className="community-form" onSubmit={async (event) => {
      event.preventDefault()
      setBusy(true)
      try {
        await communityRequest(action, { token: params.get('token'), password })
        setDone(true)
        setMessage(action === 'verify' ? 'Email confirmed. You can now sign in.' : action === 'unsubscribe' ? 'You have been unsubscribed.' : 'Password updated.')
      } catch (error) { setMessage(error instanceof Error ? error.message : 'Request failed.') }
      finally { setBusy(false) }
    }}>
      {action === 'reset' && <label>New password<input type="password" autoComplete="new-password" minLength={12} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} required /></label>}
      <button className="concept-button" disabled={busy || !params.get('token')}>{title}</button>
    </form>}
    {message && <p role="status">{message}</p>}
    <Link className="concept-text-link" to="/account">Go to reader account →</Link>
  </div></PageFrame>
}
