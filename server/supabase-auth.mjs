import { database } from './database.mjs'

export async function authenticatedUser(req, env) {
  const authorization = req.headers.authorization || ''
  if (!authorization.startsWith('Bearer ') || !env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return null
  try {
    const response = await fetch(env.SUPABASE_URL.replace(/\/$/, '') + '/auth/v1/user', {
      headers: { apikey: env.SUPABASE_SECRET_KEY, Authorization: authorization },
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) return null
    const user = await response.json()
    return user.id && user.email && user.email_confirmed_at ? user : null
  } catch { return null }
}

export async function isAdmin(user, env) {
  if (!user?.email_confirmed_at) return false
  const rows = await database(env, 'portfolio_admins?user_id=eq.' + encodeURIComponent(user.id) + '&select=user_id')
  return rows.length === 1
}
