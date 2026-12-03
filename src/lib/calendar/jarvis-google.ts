// ============================================
// JARVIS academic mentor — two Google calendars
// ============================================
// school   : read-only. Deadlines / quizzes / assignments come IN.
// personal : write. The mentor creates and updates events there.
//
// Uses the SAME OAuth client as GazeFocus (getGoogleOAuthConfig) but stores
// tokens in JarvisCalendarAccount (migration 020), one row per (user,purpose).
// Server-side only. Personal profile/diary data is NEVER sent to Google.
import { SignJWT, jwtVerify } from 'jose'
import { db } from '@/lib/db'
import { getGoogleOAuthConfig } from './google'

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const USERINFO_URL = 'https://www.googleapis.com/oauth2/v2/userinfo'
const EVENTS_URL = 'https://www.googleapis.com/calendar/v3/calendars/primary/events'

export type JarvisPurpose = 'school' | 'personal'

export interface JarvisEvent {
  id?: string
  title: string
  description?: string
  start: string            // ISO date or dateTime
  end?: string
  allDay?: boolean
}

export interface JarvisCalendarAccount {
  id: string
  userId: string
  purpose: JarvisPurpose
  email: string | null
  accessToken: string | null
  refreshToken: string | null
  tokenExpiresAt: string | null
  scope: string | null
}

function purposeOf(value: string | null): JarvisPurpose {
  return value === 'personal' ? 'personal' : 'school'
}

function scopesFor(purpose: JarvisPurpose): string {
  const base = purpose === 'school'
    ? 'https://www.googleapis.com/auth/calendar.readonly'
    : 'https://www.googleapis.com/auth/calendar.events'
  return `${base} https://www.googleapis.com/auth/userinfo.email`
}

export function jarvisRedirectUri(origin: string): string {
  return process.env.JARVIS_GOOGLE_REDIRECT_URI || `${origin}/api/jarvis/calendar/callback`
}

/** Signed state binds the callback to a user AND a purpose. */
export async function buildJarvisAuthUrl(
  userId: string,
  purpose: JarvisPurpose,
  origin: string
): Promise<string | null> {
  const config = getGoogleOAuthConfig()
  const secret = process.env.NEXTAUTH_SECRET
  if (!config || !secret) return null
  const state = await new SignJWT({ uid: userId, purpose })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('10m')
    .sign(new TextEncoder().encode(secret))
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: jarvisRedirectUri(origin),
    response_type: 'code',
    scope: scopesFor(purpose),
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
  })
  return `${AUTH_URL}?${params.toString()}`
}

export async function verifyJarvisState(state: string): Promise<{ userId: string; purpose: JarvisPurpose } | null> {
  const secret = process.env.NEXTAUTH_SECRET
  if (!secret) return null
  try {
    const { payload } = await jwtVerify(state, new TextEncoder().encode(secret))
    if (!payload.uid) return null
    return { userId: payload.uid as string, purpose: purposeOf(payload.purpose as string) }
  } catch {
    return null
  }
}

export async function connectJarvisAccount(
  userId: string,
  purpose: JarvisPurpose,
  code: string,
  origin: string
): Promise<JarvisCalendarAccount | null> {
  const config = getGoogleOAuthConfig()
  if (!config) return null
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code,
      grant_type: 'authorization_code',
      redirect_uri: jarvisRedirectUri(origin),
    }),
  })
  if (!res.ok) throw new Error(`Google token exchange failed: ${res.status}`)
  const tokens = await res.json() as { access_token: string; refresh_token?: string; expires_in: number; scope?: string }
  let email: string | null = null
  try {
    const me = await fetch(USERINFO_URL, { headers: { Authorization: `Bearer ${tokens.access_token}` } })
    if (me.ok) email = ((await me.json()) as { email?: string }).email ?? null
  } catch { /* email is cosmetic */ }

  const now = new Date().toISOString()
  const values = {
    id: crypto.randomUUID(), userId, purpose, provider: 'google', email,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token ?? null,
    tokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
    scope: tokens.scope ?? null, createdAt: now, updatedAt: now,
  }
  const { data, error } = await db
    .from('JarvisCalendarAccount')
    .upsert(values, { onConflict: 'userId,purpose' })
    .select('*')
    .single()
  if (error) throw error
  return data as unknown as JarvisCalendarAccount
}

export async function getJarvisAccount(
  userId: string, purpose: JarvisPurpose
): Promise<JarvisCalendarAccount | null> {
  const { data } = await db
    .from('JarvisCalendarAccount')
    .select('*')
    .eq('userId', userId)
    .eq('purpose', purpose)
    .maybeSingle()
  return (data as unknown as JarvisCalendarAccount) || null
}

export async function disconnectJarvisAccount(userId: string, purpose: JarvisPurpose) {
  await db.from('JarvisCalendarAccount').delete()
    .eq('userId', userId).eq('purpose', purpose)
}

async function ensureToken(userId: string, purpose: JarvisPurpose): Promise<string | null> {
  const account = await getJarvisAccount(userId, purpose)
  if (!account) return null
  const expiry = account.tokenExpiresAt ? Date.parse(account.tokenExpiresAt) : 0
  if (account.accessToken && expiry - Date.now() > 60_000) return account.accessToken
  const config = getGoogleOAuthConfig()
  if (!account.refreshToken || !config) return null
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: config.clientId, client_secret: config.clientSecret,
      grant_type: 'refresh_token', refresh_token: account.refreshToken,
    }),
  })
  if (!res.ok) return null
  const tokens = await res.json() as { access_token: string; expires_in: number }
  await db.from('JarvisCalendarAccount').update({
    accessToken: tokens.access_token,
    tokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  }).eq('userId', userId).eq('purpose', purpose)
  return tokens.access_token
}

/** READ the school calendar only. Never called for the personal account. */
export async function listJarvisEvents(
  userId: string,
  purpose: JarvisPurpose,
  days = 30
): Promise<Array<{ id: string; title: string; start: string; end?: string; description?: string }>> {
  if (purpose !== 'school') return []          // hard code-level gate
  const token = await ensureToken(userId, purpose)
  if (!token) return []
  const params = new URLSearchParams({
    timeMin: new Date().toISOString(),
    timeMax: new Date(Date.now() + days * 86400_000).toISOString(),
    maxResults: '100', singleEvents: 'true', orderBy: 'startTime',
  })
  const res = await fetch(`${EVENTS_URL}?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })
  if (!res.ok) return []
  const data = await res.json() as { items?: Array<{
    id: string; summary?: string; description?: string
    start?: { dateTime?: string; date?: string }
    end?: { dateTime?: string; date?: string }
  }> }
  return (data.items || []).map((e) => ({
    id: e.id,
    title: e.summary || '(untitled)',
    start: e.start?.dateTime || e.start?.date || '',
    end: e.end?.dateTime || e.end?.date,
    description: e.description,
  }))
}

function eventBody(ev: JarvisEvent) {
  const start = ev.allDay
    ? { date: ev.start.slice(0, 10) }
    : { dateTime: new Date(ev.start).toISOString() }
  const end = ev.end
    ? (ev.allDay ? { date: ev.end.slice(0, 10) } : { dateTime: new Date(ev.end).toISOString() })
    : undefined
  return {
    summary: ev.title.slice(0, 200),
    description: (ev.description || 'Created by JARVIS').slice(0, 2000),
    start,
    ...(end ? { end } : {}),
  }
}

/** WRITE to the personal calendar only. */
export async function putJarvisEvent(
  userId: string,
  ev: JarvisEvent
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const token = await ensureToken(userId, 'personal')
  if (!token) return { ok: false, error: 'personal calendar not connected' }
  const url = ev.id ? `${EVENTS_URL}/${encodeURIComponent(ev.id)}` : EVENTS_URL
  const res = await fetch(url, {
    method: ev.id ? 'PATCH' : 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(eventBody(ev)),
  })
  if (!res.ok) return { ok: false, error: `Google ${res.status}` }
  const data = await res.json() as { id?: string }
  return { ok: true, id: data.id || ev.id }
}

export async function deleteJarvisEvent(userId: string, eventId: string): Promise<boolean> {
  const token = await ensureToken(userId, 'personal')
  if (!token) return false
  const res = await fetch(`${EVENTS_URL}/${encodeURIComponent(eventId)}`, {
    method: 'DELETE', headers: { Authorization: `Bearer ${token}` },
  })
  return res.ok || res.status === 404 || res.status === 410
}
