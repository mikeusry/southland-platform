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
  async function server(action, first = true) {
    const response = await fetch('/api/ad-choice', {
      method: action ? 'POST' : 'GET',
      cache: 'no-store',
      credentials: 'same-origin',
      headers: action ? { 'x-ad-choice': action } : {},
      keepalive: !!action,
    })
    if (
      response.status === 428 &&
      first &&
      action === 'grant' &&
      !gpc() &&
      read() === 'allow-cleanup'
    ) {
      return server(action, false)
    }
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
    // Persist uncertainty before POST. A grant response can be lost after the
    // server committed it. Never restore permission from an unfinished request.
    let failedAllow = ['allow-cleanup', 'allow-failed'].includes(read())
    let cleanupNeeded = read() === 'allow-cleanup'
    let pendingWithdrawal = read() === 'pending'
    const show = () => {
      panel.hidden = false
      yes.disabled = gpc() || busy || pendingWithdrawal
      no.disabled = busy
      yes.textContent = failedAllow ? 'Retry Allow' : 'Allow'
      no.textContent = pendingWithdrawal
        ? 'Retry withdrawal'
        : allowed()
          ? 'Withdraw permission'
          : 'Decline'
      status.textContent = pendingWithdrawal
        ? 'Advertising is blocked here. We could not confirm your withdrawal. Please retry.'
        : gpc()
          ? 'Global Privacy Control keeps advertising off.'
          : failedAllow
            ? 'We could not confirm Allow. Advertising is off. Retry Allow or decline.'
            : allowed()
              ? 'Advertising is on for this browser.'
              : 'Advertising is off for this browser.'
    }
    settings.onclick = () => {
      show()
      no.focus()
    }
    function off(marker = 'no') {
      confirmed = false
      cookie(key, marker)
      if (d2) cookie('d2_ads_v1', 'no')
      if (!d2) window.slTrackingOff?.()
      apply(false)
      window.fbq?.('consent', 'revoke')
    }
    async function cleanup() {
      try {
        if ((await server('withdraw')) !== false) return false
        cookie(key, 'allow-failed')
        cleanupNeeded = false
        return true
      } catch {
        return false
      }
    }
    async function choose(on) {
      if (busy || (on && (gpc() || pendingWithdrawal || read() === 'pending'))) return
      busy = true
      show()
      status.textContent = 'Saving your choice…'
      try {
        if (on) {
          if (cleanupNeeded && !(await cleanup())) return
          if (gpc()) return
          cookie(key, 'allow-cleanup')
          if (read() !== 'allow-cleanup') throw Error('Cookie blocked')
          cleanupNeeded = true
        } else {
          pendingWithdrawal = true
          off('pending')
        }
        if (
          (await server(on ? 'grant' : 'withdraw')) !== on ||
          (on && (gpc() || !(await server()) || gpc() || read() !== 'allow-cleanup'))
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
        failedAllow = cleanupNeeded = pendingWithdrawal = false
        apply(on)
        panel.hidden = true
        if (on && d2) window.dispatchEvent(new Event('d2-ads-granted'))
        else location.reload()
      } catch {
        if (on && read() !== 'pending') {
          failedAllow = true
          off(cleanupNeeded ? 'allow-cleanup' : 'allow-failed')
          if (cleanupNeeded) await cleanup()
        } else {
          pendingWithdrawal = true
          off('pending')
        }
      } finally {
        busy = false
        if (!panel.hidden) show()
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
    if (pendingWithdrawal) return choose(false)
    if (failedAllow) {
      if (cleanupNeeded) {
        busy = true
        show()
        await cleanup()
        busy = false
      }
      show()
      return
    }
    if (gpc() && read() && read() !== 'no') return choose(false)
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
