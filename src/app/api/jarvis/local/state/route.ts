import { NextRequest, NextResponse } from 'next/server'
import { isJarvisLocal, localDenied } from '@/lib/jarvis-local'

const BOARD = (process.env.JARVIS_BOARD_URL || 'http://192.168.29.204:8091').replace(/\/$/, '')

/** Local-only: mirror the board's plan / focus / watch state. 404 elsewhere. */
export async function GET(request: NextRequest) {
  if (!(await isJarvisLocal(request))) return localDenied()
  try {
    const r = await fetch(`${BOARD}/api/plan/today`, { cache: 'no-store' })
    if (!r.ok) return NextResponse.json({ error: `board ${r.status}` }, { status: 502 })
    return NextResponse.json(await r.json())
  } catch {
    return NextResponse.json({ error: 'board unreachable' }, { status: 503 })
  }
}
