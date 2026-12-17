import { useEffect, useSyncExternalStore } from 'react'
import type { WritingPiece } from './writing'

type Entry = { slug: string; draft: WritingPiece | null; published: WritingPiece | null }
type State = { published: WritingPiece[]; entries: Entry[]; authenticated: boolean; loading: boolean; error: string }
const sessionKey = 'fisayo-notes-editor'
const listeners = new Set<() => void>()
let state: State = { published: [], entries: [], authenticated: false, loading: true, error: '' }
let token = ''
let started = false

function update(patch: Partial<State>) {
  state = { ...state, ...patch }
  listeners.forEach((listener) => listener())
}
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
const snapshot = () => state

async function request(path = '', password = '', body?: { piece: WritingPiece; publish: boolean }) {
  const response = await fetch('/api/notes' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      ...(password ? { Authorization: 'Bearer ' + password } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: 'no-store',
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Unable to access notes.')
  return result
}

async function refresh() {
  try {
    const result = await request()
    update({ published: result.notes.map((entry: Entry) => entry.published).filter(Boolean), loading: false, error: '' })
  } catch (error) {
    update({ loading: false, error: error instanceof Error ? error.message : 'Unable to load notes.' })
  }
}

async function login(password: string) {
  try {
    const result = await request('?manage=1', password)
    token = password
    try { sessionStorage.setItem(sessionKey, password) } catch { /* Session storage is optional. */ }
    update({ authenticated: true, entries: result.notes, error: '' })
    return true
  } catch (error) {
    update({ error: error instanceof Error ? error.message : 'Sign-in failed.' })
    return false
  }
}

function logout() {
  token = ''
  try { sessionStorage.removeItem(sessionKey) } catch { /* Session storage is optional. */ }
  update({ authenticated: false, entries: [], error: '' })
}

async function save(piece: WritingPiece, publish: boolean) {
  try {
    await request('', token, { piece, publish })
    const result = await request('?manage=1', token)
    update({ entries: result.notes, error: '' })
    await refresh()
    return true
  } catch (error) {
    update({ error: error instanceof Error ? error.message : 'Unable to save note.' })
    return false
  }
}

function initialize() {
  if (started) return
  started = true
  void refresh()
  try {
    const saved = sessionStorage.getItem(sessionKey)
    if (saved) void login(saved).then((ok) => { if (!ok) logout() })
  } catch { /* Session storage is optional. */ }
}

export function useNotes() {
  const current = useSyncExternalStore(subscribe, snapshot, snapshot)
  useEffect(initialize, [])
  return { ...current, login, logout, save, refresh }
}
