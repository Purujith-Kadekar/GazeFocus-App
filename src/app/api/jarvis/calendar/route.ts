import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth-helper'
import {
  deleteJarvisEvent,
  disconnectJarvisAccount,
  getJarvisAccount,
  listJarvisEvents,
  putJarvisEvent,
  type JarvisPurpose,
} from '@/lib/calendar/jarvis-google'
import { getGoogleOAuthConfig } from '@/lib/calendar/google'

/**
 * GET  ?events=1            -> school-calendar deadlines + connection status
 * POST {title,start,end...} -> write to the PERSONAL calendar only
 * DELETE ?purpose=...       -> disconnect one account
 */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const school = await getJarvisAccount(user.id, 'school')
    const personal = await getJarvisAccount(user.id, 'personal')
    const out: Record<string, unknown> = {
      configured: Boolean(getGoogleOAuthConfig()),
      school: { connected: Boolean(school), email: school?.email ?? null },
      personal: { connected: Boolean(personal), email: personal?.email ?? null },
    }
    if (request.nextUrl.searchParams.get('events') === '1') {
      out.events = await listJarvisEvents(user.id, 'school', 45)
    }
    return NextResponse.json(out)
  } catch (error) {
    console.error('JARVIS calendar status failed:', error)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const body = await request.json()
    if (typeof body?.title !== 'string' || !body.title.trim() || !body.start) {
      return NextResponse.json({ error: 'title and start are required' }, { status: 400 })
    }
    const result = await putJarvisEvent(user.id, {
      title: body.title.trim().slice(0, 200),
      description: typeof body.description === 'string' ? body.description : undefined,
      start: String(body.start),
      end: body.end ? String(body.end) : undefined,
      allDay: Boolean(body.allDay),
      id: body.id ? String(body.id) : undefined,
    })
    return NextResponse.json(result, { status: result.ok ? 200 : 502 })
  } catch (error) {
    console.error('JARVIS calendar write failed:', error)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const purpose: JarvisPurpose =
    request.nextUrl.searchParams.get('purpose') === 'personal' ? 'personal' : 'school'
  await disconnectJarvisAccount(user.id, purpose)
  return NextResponse.json({ ok: true, purpose })
}
