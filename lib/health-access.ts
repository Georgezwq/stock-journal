import { createHash, timingSafeEqual } from 'crypto'
import { cookies } from 'next/headers'

export const HEALTH_COOKIE = 'health_shared_access'
export function healthToken(password: string) { return createHash('sha256').update(`stock-journal-health:${password}`).digest('hex') }
export function hasHealthAccess() {
  const password = process.env.HEALTH_SHARED_PASSWORD
  const actual = cookies().get(HEALTH_COOKIE)?.value
  if (!password || !actual) return false
  const expected = healthToken(password)
  return actual.length === expected.length && timingSafeEqual(Buffer.from(actual), Buffer.from(expected))
}
