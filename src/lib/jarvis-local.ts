import { NextRequest } from 'next/server'
import { getCurrentUser } from './auth-helper'

/**
 * Local-only gate for JARVIS routes/pages.
 *
 * FAILS CLOSED: if JARVIS_LOCAL_TOKEN is not set, nothing is local — a Vercel
 * deploy without the token returns 404 for every local route. With the token
 * set, a request must ALSO come from loopback or the board's LAN subnet and
 * carry a signed-in GazeFocus user (Firebase/NextAuth).
 *
 * Never return 401/403 here: 404 hides the existence of the route.
 */
const LAN_PREFIXES = ['127.', '::1', '192.168.', '10.', '172.16.', '172.17.',
  '172.18.', '172.19.', '172.20.', '172.21.', '172.22.', '172.23.',
  '172.24.', '172.25.', '172.26.', '172.27.', '172.28.', '172.29.',
  '172.30.', '172.31.']

export function isLocalIp(ip: string | null | undefined): boolean {
  if (!ip) return false
  const clean = ip.split(',')[0].trim().replace(/^::ffff:/, '')
  return LAN_PREFIXES.some((p) => clean === p.replace(/\.$/, '') || clean.startsWith(p))
}

export async function isJarvisLocalHeaders(
  h: Headers,
  fallbackHost = ''
): Promise<boolean> {
  const token = process.env.JARVIS_LOCAL_TOKEN
  if (!token) return false
  if (h.get('x-jarvis-token') !== token) return false
  const ip = h.get('x-forwarded-for') || h.get('x-real-ip') || fallbackHost
  if (!isLocalIp(ip)) return false
  try {
    return Boolean(await getCurrentUser())
  } catch {
    return false
  }
}

export async function isJarvisLocal(request: NextRequest): Promise<boolean> {
  return isJarvisLocalHeaders(request.headers, request.nextUrl.hostname)
}

export function localDenied() {
  return new Response('Not found', { status: 404 })
}
