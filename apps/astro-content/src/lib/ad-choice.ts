type Binding = { fetch(request: Request): Promise<Response> }
type Runtime = {
  runtime?: { env?: { AD_CHOICES?: Binding }; ctx?: { waitUntil(p: Promise<unknown>): void } }
}
const siteHosts = ['southlandorganics.com']
export function siteRequest(request: Request, locals: unknown, page = false) {
  const binding = (locals as Runtime).runtime?.env?.AD_CHOICES
  const url = new URL(request.url)
  if (!binding || !siteHosts.includes(url.host) || url.protocol !== 'https:') return
  const headers = new Headers()
  const token = (request.headers.get('cookie') || '')
    .split(';')
    .filter((v) => v.trim().startsWith('__Host-ad-choice='))
    .join(';')
  if (token) headers.set('cookie', token.trim())
  for (const name of [
    'origin',
    'sec-fetch-site',
    'sec-fetch-dest',
    'sec-gpc',
    'purpose',
    'sec-purpose',
    'x-ad-choice',
  ]) {
    const value = request.headers.get(name)
    if (value !== null) headers.set(name, value)
  }
  const target = new URL('/api/ad-choice', url.origin)
  if (page) {
    target.pathname = '/landing'
    headers.set('x-storefront-document', '1')
    for (const key of ['gclid', 'fbclid'])
      for (const value of url.searchParams.getAll(key)) target.searchParams.append(key, value)
  }
  return binding.fetch(new Request(target, { method: request.method, headers }))
}
export function observeDocument(request: Request, response: Response, locals: unknown) {
  try {
    const ctx = (locals as Runtime).runtime?.ctx
    if (
      !ctx ||
      request.method !== 'GET' ||
      response.status !== 200 ||
      !response.headers.get('content-type')?.startsWith('text/html')
    )
      return
    const url = new URL(request.url)
    if (
      /^\/(api|admin|checkout|cart|account)(\/|$)/.test(url.pathname) ||
      !(url.searchParams.has('gclid') || url.searchParams.has('fbclid'))
    )
      return
    const cookie = request.headers.get('cookie') || ''
    if (
      !cookie.includes('__Host-ad-choice=') ||
      !/(?:^|;\s*)__Host-sl-choice-v2=[a-f0-9-]{36}(?:;|$)/.test(cookie) ||
      /(?:^|;\s*)sl_tracking_off=1(?:;|$)/.test(cookie)
    )
      return
    const work = siteRequest(request, locals, true)
    if (work) ctx.waitUntil(work.then((r) => r.body?.cancel()).catch(() => undefined))
  } catch {
    /* Evidence is optional. Never interrupt a page response. */
  }
}
