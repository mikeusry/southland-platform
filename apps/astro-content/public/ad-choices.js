/* global window, document, localStorage, navigator, location, CustomEvent, Event, crypto, fetch */
;(() => {
  const d2 = false
  const key = d2 ? '__Host-d2-choice-v2' : '__Host-sl-choice-v2'
  const domain = d2 ? 'd2sanitizers.com' : 'southlandorganics.com'
  const gpc = () => navigator.globalPrivacyControl === true
  const read = () =>
    document.cookie
      .split(';')
      .map((c) => c.trim())
      .find((c) => c.startsWith(key + '='))
      ?.slice(key.length + 1)
  const cookie = (name, value, age = 2592000) => {
    document.cookie =
      name +
      '=' +
      value +
      '; Path=/; SameSite=Lax; Secure' +
      (name.startsWith('__Host-') ? '' : '; Domain=' + domain) +
      '; Max-Age=' +
      age
  }
  // Keep checkout's existing join cookie only after a server-confirmed decision.
  // Never migrate a legacy browser grant into the independent ledger.
  if (d2 && !read() && /(?:^|;\s*)d2_ads_v1=/.test(document.cookie)) {
    if (/(?:^|;\s*)d2_ads_v1=no(?:;|$)/.test(document.cookie)) cookie(key, 'no')
    cookie('d2_ads_v1', 'no')
  }
  let confirmed = false
  const allowed = () => confirmed && !gpc() && /^[a-f0-9-]{36}$/.test(read() || '')
  if (d2) window.d2AdsAllowed = allowed
  const apply = (on) => {
    try {
      const prior = JSON.parse(localStorage.getItem('pd_consent') || '{}')
      localStorage.setItem(
        'pd_consent',
        JSON.stringify(d2 ? { ...prior, marketing: on } : { analytics: on, marketing: on })
      )
    } catch {
      /* The browser may disable storage. */
    }
    window.dispatchEvent(new CustomEvent('pd-consent-update', { detail: { marketing: on } }))
  }
  if (d2) apply(false)
  async function server(action) {
    const response = await fetch('/api/ad-choice', {
      method: action ? 'POST' : 'GET',
      cache: 'no-store',
      credentials: 'same-origin',
      headers: action ? { 'x-ad-choice': action } : {},
      keepalive: !!action,
    })
    if (!response.ok) throw Error('Unavailable')
    const data = await response.json()
    if (typeof data.allowed !== 'boolean') throw Error('Invalid choice')
    return data.allowed
  }
  document.addEventListener('DOMContentLoaded', async () => {
    const el = (id) => document.getElementById('d2-ad-' + id)
    const panel = el('panel'),
      settings = el('settings'),
      status = el('status'),
      yes = el('yes'),
      no = el('no')
    if (!panel || !settings || !status || !yes || !no) return
    let busy = false
    const show = () => {
      panel.hidden = false
      yes.disabled = gpc() || busy || read() === 'pending'
      no.disabled = busy
      no.textContent = allowed() ? 'Withdraw permission' : 'Decline'
      status.textContent = gpc()
        ? 'Global Privacy Control keeps advertising off.'
        : allowed()
          ? 'Advertising is on for this browser.'
          : 'Advertising is off for this browser.'
    }
    settings.onclick = () => {
      show()
      no.focus()
    }
    function off() {
      confirmed = false
      cookie(key, 'no')
      if (d2) cookie('d2_ads_v1', 'no')
      if (!d2) window.slTrackingOff?.()
      apply(false)
      window.fbq?.('consent', 'revoke')
    }
    async function choose(on) {
      if (busy || (on && gpc())) return
      busy = true
      if (!on) {
        off()
        cookie(key, 'pending')
      }
      show()
      status.textContent = 'Saving your choice…'
      try {
        if (
          (await server(on ? 'grant' : 'withdraw')) !== on ||
          (on && (gpc() || !(await server())))
        )
          throw Error('Not saved')
        if (on && !d2) {
          cookie('sl_tracking_off', '', 0)
          document.cookie = 'sl_tracking_off=; Path=/; Secure; Max-Age=0'
        }
        const value = on ? crypto.randomUUID() : 'no'
        cookie(key, value)
        if (read() !== value) throw Error('Cookie blocked')
        if (on && !d2 && /(?:^|;\s*)sl_tracking_off=1(?:;|$)/.test(document.cookie))
          throw Error('Opt-out remains')
        if (d2) cookie('d2_ads_v1', value)
        confirmed = on
        apply(on)
        panel.hidden = true
        if (on && d2) window.dispatchEvent(new Event('d2-ads-granted'))
        else location.reload()
      } catch {
        off()
        cookie(key, 'pending')
        busy = false
        show()
        yes.disabled = true
        status.textContent =
          'Advertising is blocked here. We could not confirm the server update. Retry to save your withdrawal.'
        no.textContent = 'Retry withdrawal'
      } finally {
        busy = false
      }
    }
    yes.onclick = () => choose(true)
    no.onclick = () => choose(false)
    const sync = () => {
      if (confirmed && !allowed()) {
        confirmed = false
        window.fbq?.('consent', 'revoke')
        location.reload()
      }
    }
    window.addEventListener('storage', sync)
    window.addEventListener('pageshow', sync)
    window.addEventListener('focus', sync)
    if (read() === 'pending' || (gpc() && read() && read() !== 'no')) return choose(false)
    if (!read() || read() === 'no') {
      if (!read() && !gpc()) show()
      return
    }
    try {
      const active = await server()
      if (busy) return
      if (!active || gpc()) {
        off()
        show()
        return
      }
      confirmed = true
      if (d2 && allowed()) {
        apply(true)
        window.dispatchEvent(new Event('d2-ads-granted'))
      }
    } catch {
      if (!busy) {
        off()
        show()
      }
    }
  })
})()
