import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { isJarvisLocalHeaders } from '@/lib/jarvis-local'

export const dynamic = 'force-dynamic'

/**
 * Local-only board console. Returns 404 for every public/Vercel request
 * unless JARVIS_LOCAL_TOKEN is set AND the request comes from loopback/LAN
 * with a signed-in GazeFocus user.
 */
export default async function JarvisLocalPage() {
  const h = await headers()
  if (!(await isJarvisLocalHeaders(h, h.get('host') || ''))) notFound()

  const board = process.env.JARVIS_BOARD_URL || 'http://192.168.29.204:8091'
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-8">
      <h1 className="text-2xl font-bold">JARVIS local console</h1>
      <p className="text-sm text-muted-foreground">
        Only reachable from the board LAN with the local token. Nothing here is public.
      </p>
      <ul className="space-y-2 text-sm">
        <li><code>GET {board}/api/status</code> — model + services</li>
        <li><code>GET {board}/api/plan/today</code> — today&apos;s enforced plan</li>
        <li><code>POST {board}/api/plan/goals</code> &nbsp;{`{ "text": "…" }`}</li>
        <li><code>POST {board}/api/plan/checkin</code> &nbsp;{`{ "id": "…", "done": true }`}</li>
        <li><code>POST {board}/api/watch/sync</code> — push plan to the BLE watch</li>
        <li><code>POST /api/jarvis/local/voice</code> — WAV → board ASR → task</li>
      </ul>
      <a className="inline-block rounded bg-primary px-4 py-2 text-sm text-primary-foreground"
        href="/api/jarvis/local/state">Fetch board plan (JSON)</a>
    </main>
  )
}
