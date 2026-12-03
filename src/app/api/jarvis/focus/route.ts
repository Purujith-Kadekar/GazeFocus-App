import { NextRequest, NextResponse } from 'next/server'

// Optional fallback ingest for the Chrome extension / Windows runner when
// they cannot reach the board directly. The board remains the only store:
// this route forwards scrubbed telemetry and never persists it in the cloud.
const BOARD = (process.env.JARVIS_BOARD_URL || 'http://192.168.29.204:8091').replace(/\/$/, '')
const TOKEN = process.env.JARVIS_SYNC_TOKEN || ''

export async function GET(request: NextRequest) {
  if (TOKEN && request.headers.get('x-jarvis-token') !== TOKEN) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  try {
    const r = await fetch(`${BOARD}/api/focus/stats`, { cache: 'no-store' })
    if (!r.ok) return NextResponse.json({ error: `board ${r.status}` }, { status: 502 })
    return NextResponse.json(await r.json())
  } catch {
    return NextResponse.json({ error: 'board unreachable' }, { status: 503 })
  }
}

export async function POST(request: NextRequest) {
  if (TOKEN && request.headers.get('x-jarvis-token') !== TOKEN) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  try {
    const body = await request.json()
    const kind = body?.kind
    const path = kind === 'youtube' ? '/api/focus/youtube'
      : kind === 'shorts' ? '/api/focus/shorts'
        : kind === 'tabs' ? '/api/focus/tabs' : ''
    if (!path) return NextResponse.json({ error: 'unknown kind' }, { status: 400 })
    const r = await fetch(`${BOARD}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!r.ok) return NextResponse.json({ error: `board ${r.status}` }, { status: 502 })
    return NextResponse.json(await r.json())
  } catch {
    return NextResponse.json({ error: 'board unreachable' }, { status: 503 })
  }
}
