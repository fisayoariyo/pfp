import { useEffect, useSyncExternalStore } from 'react'
import type { SupabaseClient, Session } from '@supabase/supabase-js'

export type Reader = { id: string; name: string; email: string; subscribed: boolean; admin: boolean }
export type Comment = { id: string; name: string; body: string; created_at: string; parent_id: string | null }
type Result = { user?: Reader; comments?: Comment[]; comment?: Comment; message?: string }
type AuthState = { reader: Reader | null; loading: boolean; error: string }
let state: AuthState = { reader: null, loading: true, error: '' }
let clientPromise: Promise<SupabaseClient> | undefined
let started = false
let generation = 0
const listeners = new Set<() => void>()
const snapshot = () => state
export function subscribeAuth(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export const authSnapshot = () => state
function update(patch: Partial<AuthState>) {
  state = { ...state, ...patch }
  listeners.forEach((listener) => listener())
}
export function supabase() {
  if (!clientPromise) clientPromise = (async () => {
    const response = await fetch('/api/community?config=1')
    const config = await response.json()
    if (!response.ok) throw new Error(config.error || 'Supabase Auth is not configured.')
    const { createClient } = await import('@supabase/supabase-js')
    return createClient(config.url, config.key)
  })().catch((error) => { clientPromise = undefined; throw error })
  return clientPromise
}
async function sync(session: Session | null) {
  const current = ++generation
  if (!session) { update({ reader: null, loading: false, error: '' }); return }
  try {
    const response = await fetch('/api/community', { headers: { Authorization: 'Bearer ' + session.access_token }, cache: 'no-store' })
    const result = await response.json()
    if (!response.ok) throw new Error(result.error || 'Unable to load your account.')
    if (current === generation) update({ reader: result.user, loading: false, error: '' })
  } catch (error) {
    if (current === generation) update({ reader: null, loading: false, error: error instanceof Error ? error.message : 'Account unavailable.' })
  }
}
function initialize() {
  if (started) return
  started = true
  void supabase().then((client) => {
    client.auth.onAuthStateChange((_event, session) => { setTimeout(() => void sync(session), 0) })
  }).catch((error) => update({ loading: false, error: error.message }))
}
export async function accessToken() {
  const client = await supabase()
  const { data } = await client.auth.getSession()
  return data.session?.access_token || ''
}
export async function communityRequest(action: string, data: Record<string, unknown> = {}): Promise<Result> {
  if (['signup', 'login', 'forgot', 'resend', 'reset'].includes(action)) {
    const client = await supabase()
    const email = String(data.email || '')
    const password = String(data.password || '')
    if (action === 'signup') {
      const { error } = await client.auth.signUp({ email, password, options: {
        emailRedirectTo: window.location.origin + '/account',
        data: { display_name: String(data.name || '').slice(0, 60), newsletter_opt_in: data.subscribed === true },
      } })
      if (error) throw error
      return { message: 'Check your email to confirm your account.' }
    }
    if (action === 'login') {
      const { data: result, error } = await client.auth.signInWithPassword({ email, password })
      if (error) throw error
      await sync(result.session)
      return { message: 'Signed in.' }
    }
    if (action === 'forgot') {
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/account/reset' })
      if (error) throw error
      return { message: 'If the account exists, a reset link has been sent.' }
    }
    if (action === 'resend') {
      const { error } = await client.auth.resend({ type: 'signup', email, options: { emailRedirectTo: window.location.origin + '/account' } })
      if (error) throw error
      return { message: 'If confirmation is needed, an email has been sent.' }
    }
    const { error } = await client.auth.updateUser({ password })
    if (error) throw error
    return { message: 'Password updated.' }
  }
  const token = action === 'unsubscribe' ? '' : await accessToken()
  const response = await fetch('/api/community', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify({ action, ...data }),
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Something went wrong.')
  if (result.user) update({ reader: result.user })
  return result
}
export async function fetchComments(slug: string): Promise<Comment[]> {
  const response = await fetch('/api/community?comments=' + encodeURIComponent(slug), { cache: 'no-store' })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Unable to load comments.')
  return result.comments
}
export function readerLogout() {
  void supabase().then((client) => client.auth.signOut()).then(() => update({ reader: null })).catch(() => {})
}
export function useAuth() {
  const current = useSyncExternalStore(subscribeAuth, snapshot, snapshot)
  useEffect(initialize, [])
  return current
}
export function useReader() { return useAuth().reader }
