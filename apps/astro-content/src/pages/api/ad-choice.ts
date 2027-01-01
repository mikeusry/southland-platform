import type { APIRoute } from 'astro'
import { siteRequest } from '../../lib/ad-choice'
export const prerender = false
export const GET: APIRoute = async ({ request, locals }) => {
  try {
    const res = await siteRequest(request, locals)
    if (res) return res
  } catch {
    /* No grant on a service failure. */
  }
  return Response.json(
    { allowed: false },
    { status: 503, headers: { 'cache-control': 'no-store' } }
  )
}
export const POST: APIRoute = async (context) => beforeGrant(context.request) ?? GET(context)

// Require an established HttpOnly subject before the first grant. A lost
// acknowledgement can then be withdrawn with the same credential.
function beforeGrant(request: Request) {
  const h = request.headers
  if (h.get('x-ad-choice') !== 'grant') return
  const u = new URL(request.url)
  const json = (status: number, cookie?: string) =>
    Response.json(
      { allowed: false },
      {
        status,
        headers: {
          'Cache-Control': 'private, no-store',
          ...(cookie ? { 'Set-Cookie': cookie } : {}),
        },
      }
    )
  if (
    u.protocol !== 'https:' ||
    !['southlandorganics.com'].includes(u.host) ||
    h.get('origin') !== u.origin ||
    h.get('sec-fetch-site') !== 'same-origin' ||
    (h.has('sec-gpc') && h.get('sec-gpc') !== '0')
  )
    return json(403)
  const tokens = (h.get('cookie') || '')
    .split(';')
    .map((v) => v.trim())
    .filter((v) => v.startsWith('__Host-ad-choice='))
  if (tokens.length === 1 && /^__Host-ad-choice=[a-f0-9]{64}$/.test(tokens[0])) return
  if (tokens.length > 1) return json(409)
  const token = (crypto.randomUUID() + crypto.randomUUID()).replaceAll('-', '')
  return json(
    428,
    '__Host-ad-choice=' + token + '; Path=/; Max-Age=2592000; Secure; HttpOnly; SameSite=Lax'
  )
}
