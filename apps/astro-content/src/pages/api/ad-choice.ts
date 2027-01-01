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
export const POST = GET
