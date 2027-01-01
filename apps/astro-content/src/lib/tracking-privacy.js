/* global window, document, localStorage, navigator, location */
// Runs synchronously before the first optional script on every public layout.
;(() => {
  const key = 'sl_tracking_off'
  const denied = JSON.stringify({ analytics: false, marketing: false })
  const cookieOff = () => /(?:^|;\s*)sl_tracking_off=1(?:;|$)/.test(document.cookie)
  function blocked() {
    try {
      if (navigator.globalPrivacyControl === true || cookieOff()) return true
      const saved = localStorage.getItem('pd_consent')
      if (!saved || !/(?:^|;\s*)__Host-sl-choice-v2=[a-f0-9-]{36}(?:;|$)/.test(document.cookie))
        return true
      const choice = JSON.parse(saved)
      return choice?.analytics !== true || choice?.marketing !== true
    } catch {
      return true
    }
  }

  function clearTracking() {
    const optional =
      /^(?:_?pd_|_fb[cp]$|_ga(?:_|$)|_gid$|_gat|_gcl_|sl_(?:gclid|utm_|landing_page|segment)|southland-chat-(?:visits|proactive)$|sentryReplaySession$)/
    for (const storage of ['localStorage', 'sessionStorage']) {
      try {
        const store = window[storage]
        for (const name of Object.keys(store)) {
          if (name !== 'pd_consent' && optional.test(name)) store.removeItem(name)
        }
      } catch {
        /* Unavailable storage must not enable tags. */
      }
    }
    try {
      for (const item of document.cookie.split(';')) {
        const name = item.trim().split('=')[0]
        if (!optional.test(name)) continue
        for (const domain of ['', '; Domain=southlandorganics.com']) {
          document.cookie = name + '=; Max-Age=0; Path=/; SameSite=Lax' + domain
        }
      }
    } catch {
      /* Cookies may be disabled. */
    }
  }

  const started = !blocked()
  window.slTrackingAllowed = () => started && !blocked()
  if (!started) clearTracking()
  window.slTrackingOff = () => {
    let saved = false
    try {
      const domain = /(^|\.)southlandorganics\.com$/.test(location.hostname)
        ? '; Domain=southlandorganics.com'
        : ''
      const secure = location.protocol === 'https:' ? '; Secure' : ''
      document.cookie = key + '=1; Max-Age=31536000; Path=/; SameSite=Lax' + secure + domain
      saved = cookieOff()
    } catch {
      /* Local storage can still persist the choice. */
    }
    try {
      localStorage.setItem('pd_consent', denied)
      saved = saved || localStorage.getItem('pd_consent') === denied
    } catch {
      /* Cookie fallback above. */
    }
    clearTracking()
    return saved
  }

  // Unload third-party libraries in another open tab or a restored page.
  let refreshing = false
  function refresh() {
    if (started && !refreshing && blocked()) {
      refreshing = true
      window.pdPixel?.setConsent?.({ analytics: false, marketing: false })
      clearTracking()
      location.reload()
    }
  }
  window.addEventListener('storage', refresh)
  window.addEventListener('pageshow', refresh)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh()
  })
})()
