import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth-helper'

const BOARD = (process.env.JARVIS_BOARD_URL || 'http://192.168.29.204:8091').replace(/\/$/, '')

export async function GET(request: NextRequest) {
  if (!await getCurrentUser()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const r = await fetch(`${BOARD}/api/plan/end-of-day`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
    })
    if (!r.ok) return NextResponse.json({ error: `board ${r.status}` }, { status: 502 })
    return NextResponse.json(await r.json())
  } catch {
    return NextResponse.json({ error: 'board unreachable' }, { status: 503 })
  }
}
