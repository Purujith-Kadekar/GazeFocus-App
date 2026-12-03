import { NextRequest, NextResponse } from 'next/server'

const BOARD = (process.env.JARVIS_BOARD_URL || 'http://192.168.29.204:8091').replace(/\/$/, '')
const TOKEN = process.env.JARVIS_SYNC_TOKEN || ''

export async function POST(request: NextRequest) {
  if (TOKEN && request.headers.get('x-jarvis-token') !== TOKEN) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  try {
    const body = await request.json()
    if (typeof body?.id !== 'string' || typeof body?.done !== 'boolean') {
      return NextResponse.json({ error: 'id and done are required' }, { status: 400 })
    }
    const r = await fetch(`${BOARD}/api/plan/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: body.id, done: body.done }),
    })
    if (!r.ok) return NextResponse.json({ error: `board ${r.status}` }, { status: 502 })
    return NextResponse.json(await r.json())
  } catch {
    return NextResponse.json({ error: 'board unreachable' }, { status: 503 })
  }
}
