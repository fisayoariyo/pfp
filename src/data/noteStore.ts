import { useEffect, useSyncExternalStore } from 'react'
import type { WritingPiece } from './writing'
import { accessToken, communityRequest, readerLogout, useAuth } from './communityStore'

type Entry = { slug: string; draft: WritingPiece | null; published: WritingPiece | null }
type State = { published: WritingPiece[]; entries: Entry[]; managed: boolean; loading: boolean; error: string }
let state: State = { published: [], entries: [], managed: false, loading: true, error: '' }
let started = false
let managing = ''
const listeners = new Set<() => void>()
const snapshot = () => state
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
function update(patch: Partial<State>) {
  state = { ...state, ...patch }
  listeners.forEach((listener) => listener())
}
async function request(path = '', manage = false, body?: { piece: WritingPiece; publish: boolean } | { action: 'unpublish'; slug: string }) {
  const token = manage || body ? await accessToken() : ''
  const response = await fetch('/api/notes' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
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
async function loadManage(id: string) {
  managing = id
  update({ managed: false, entries: [] })
  try {
    const result = await request('?manage=1', true)
    if (managing === id) update({ entries: result.notes, managed: true, error: '' })
  } catch (error) {
    if (managing === id) update({ managed: true, error: error instanceof Error ? error.message : 'Unable to load drafts.' })
  }
}
export async function hideComment(id: string) {
  await communityRequest('hide-comment', { id })
}
async function save(piece: WritingPiece, publish: boolean) {
  try {
    await request('', true, { piece, publish })
    const result = await request('?manage=1', true)
    update({ entries: result.notes, error: '' })
    await refresh()
    return true
  } catch (error) {
    update({ error: error instanceof Error ? error.message : 'Unable to save note.' })
    return false
  }
}
async function removePublished(slug: string) {
  try {
    await request('', true, { action: 'unpublish', slug })
    const result = await request('?manage=1', true)
    update({ entries: result.notes, error: '' })
    await refresh()
    return true
  } catch (error) {
    update({ error: error instanceof Error ? error.message : 'Unable to remove note.' })
    return false
  }
}
export function useNotes() {
  const current = useSyncExternalStore(subscribe, snapshot, snapshot)
  const { reader, loading: authLoading } = useAuth()
  const adminId = reader?.admin ? reader.id : ''
  useEffect(() => {
    if (!started) { started = true; void refresh() }
  }, [])
  useEffect(() => {
    if (authLoading) return
    if (adminId && managing !== adminId) void loadManage(adminId)
    if (!adminId && managing) {
      managing = ''
      update({ entries: [], managed: false })
    }
  }, [adminId, authLoading])
  return { ...current, authenticated: Boolean(adminId), authLoading, reader,
    login: (email: string, password: string) => communityRequest('login', { email, password }),
    logout: readerLogout, save, removePublished, refresh }
}
