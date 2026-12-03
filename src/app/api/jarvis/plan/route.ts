import { NextRequest, NextResponse } from 'next/server'

// Local-first proxy to the Ventuno Q academic mentor. The board is reachable
// only when the webapp runs on the same LAN (dev machine or a local deploy);
// a cloud deployment will simply get an error, never a cloud fallback.
const BOARD = (process.env.JARVIS_BOARD_URL || 'http://192.168.29.204:8091').replace(/\/$/, '')
const TOKEN = process.env.JARVIS_SYNC_TOKEN || ''

function authorized(request: NextRequest): boolean {
  if (!TOKEN) return true // local development
  return request.headers.get('x-jarvis-token') === TOKEN
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const r = await fetch(`${BOARD}/api/plan/today`, { cache: 'no-store' })
    if (!r.ok) return NextResponse.json({ error: `board ${r.status}` }, { status: 502 })
    return NextResponse.json(await r.json())
  } catch {
    return NextResponse.json({ error: 'board unreachable' }, { status: 503 })
  }
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const body = await request.json()
    if (typeof body?.text !== 'string' || !body.text.trim()) {
      return NextResponse.json({ error: 'text is required' }, { status: 400 })
    }
    const r = await fetch(`${BOARD}/api/plan/goals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: body.text.trim().slice(0, 1000), use_llm: !!body.use_llm }),
    })
    if (!r.ok) return NextResponse.json({ error: `board ${r.status}` }, { status: 502 })
    return NextResponse.json(await r.json())
  } catch {
    return NextResponse.json({ error: 'board unreachable' }, { status: 503 })
  }
}
