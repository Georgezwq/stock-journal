import { NextRequest, NextResponse } from 'next/server'

async function token(password: string) {
  const bytes = new TextEncoder().encode(`stock-journal-health:${password}`)
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(hash)).map(value => value.toString(16).padStart(2, '0')).join('')
}

export async function middleware(request: NextRequest) {
  const password = process.env.HEALTH_SHARED_PASSWORD
  const allowed = password && request.cookies.get('health_shared_access')?.value === await token(password)
  if (allowed) return NextResponse.next()
  const url = request.nextUrl.clone(); url.pathname = '/health-access'; url.searchParams.set('next', request.nextUrl.pathname)
  return NextResponse.redirect(url)
}

export const config = { matcher: ['/health/:path*', '/exercise/:path*'] }
