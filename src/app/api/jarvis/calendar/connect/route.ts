import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth-helper'
import { buildJarvisAuthUrl, type JarvisPurpose } from '@/lib/calendar/jarvis-google'

export async function GET(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const purpose = (request.nextUrl.searchParams.get('purpose') === 'personal'
    ? 'personal' : 'school') as JarvisPurpose
  const origin = process.env.NEXTAUTH_URL || request.nextUrl.origin
  const url = await buildJarvisAuthUrl(user.id, purpose, origin)
  if (!url) return NextResponse.json({ error: 'Google OAuth not configured' }, { status: 503 })
  return NextResponse.redirect(url)
}
