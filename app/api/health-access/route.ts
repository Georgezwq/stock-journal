import { NextRequest, NextResponse } from 'next/server'
import { HEALTH_COOKIE, healthToken } from '@/lib/health-access'

export async function POST(request: NextRequest) {
  const { password } = await request.json()
  const expected = process.env.HEALTH_SHARED_PASSWORD
  if (!expected || password !== expected) return NextResponse.json({ error: '共享密码不正确' }, { status: 401 })
  const response = NextResponse.json({ ok: true })
  response.cookies.set(HEALTH_COOKIE, healthToken(expected), { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 60 * 60 * 24 * 365, path: '/' })
  return response
}
