import { NextRequest, NextResponse } from 'next/server'
import {
  connectJarvisAccount,
  verifyJarvisState,
} from '@/lib/calendar/jarvis-google'

export async function GET(request: NextRequest) {
  const origin = process.env.NEXTAUTH_URL || request.nextUrl.origin
  const done = (purpose: string, status: string) =>
    NextResponse.redirect(new URL(`/jarvis?calendar=${status}&purpose=${purpose}`, origin))
  try {
    const code = request.nextUrl.searchParams.get('code')
    const state = request.nextUrl.searchParams.get('state')
    if (request.nextUrl.searchParams.get('error')) return done('school', 'denied')
    if (!code || !state) return done('school', 'error')
    const verified = await verifyJarvisState(state)
    if (!verified) return done('school', 'expired')
    const account = await connectJarvisAccount(verified.userId, verified.purpose, code, origin)
    if (!account) return done(verified.purpose, 'error')
    return done(verified.purpose, 'connected')
  } catch (error) {
    console.error('JARVIS calendar callback failed:', error)
    return done('school', 'error')
  }
}
