import { NextRequest, NextResponse } from 'next/server'
import { isJarvisLocal, localDenied } from '@/lib/jarvis-local'

const BOARD = (process.env.JARVIS_BOARD_URL || 'http://192.168.29.204:8091').replace(/\/$/, '')
const APP = (process.env.JARVIS_APP_URL || 'http://192.168.29.204:8090').replace(/\/$/, '')

/**
 * Local-only voice note: WAV arrives from the watch/Windows runner via BLE
 * bridge, is transcribed by the board's ASR, and stored locally by the board.
 * The transcript is NEVER sent to Google or any other web service.
 */
export async function POST(request: NextRequest) {
  if (!(await isJarvisLocal(request))) return localDenied()
  try {
    const body = await request.json()
    if (typeof body?.wav_b64 !== 'string') {
      return NextResponse.json({ error: 'wav_b64 required' }, { status: 400 })
    }
    // 1. Transcribe ON THE BOARD (never in the cloud).
    const asr = await fetch(`${APP}/asr`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wav_b64: body.wav_b64 }),
    })
    if (!asr.ok) return NextResponse.json({ error: `asr ${asr.status}` }, { status: 502 })
    const transcript = ((await asr.json()) as { text?: string }).text || ''
    // 2. Let the local mentor turn it into a timed task if it is a commitment.
    let plan: unknown = null
    if (transcript.trim()) {
      const p = await fetch(`${BOARD}/api/plan/goals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: transcript, use_llm: true }),
      })
      if (p.ok) plan = await p.json()
    }
    // Nothing personal is forwarded to Google here.
    return NextResponse.json({ ok: true, transcript, plan })
  } catch {
    return NextResponse.json({ error: 'board unreachable' }, { status: 503 })
  }
}
