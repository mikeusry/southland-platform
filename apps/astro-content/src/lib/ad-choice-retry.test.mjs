import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { webcrypto } from 'node:crypto'
import { runInNewContext } from 'node:vm'
import test from 'node:test'
const source = readFileSync(new URL('../../public/ad-choices.js', import.meta.url), 'utf8')
function session() {
  const jar = new Map(),
    actions = []
  const state = {
    active: false,
    dropGrant: false,
    dropWithdraw: false,
    dropCheck: false,
    gpc: false,
  }
  const load = async () => {
    const elements = {},
      listeners = {}
    const document = {
      get cookie() {
        return Array.from(jar, ([k, v]) => k + '=' + v).join('; ')
      },
      set cookie(value) {
        const [k, v] = value.split(';')[0].split('=')
        jar.set(k, v)
      },
      addEventListener(name, cb) {
        listeners[name] = cb
      },
      getElementById(id) {
        return (elements[id] ??= { focus() {} })
      },
    }
    const window = { addEventListener() {}, dispatchEvent() {}, slTrackingOff() {} }
    runInNewContext(source, {
      window,
      document,
      crypto: webcrypto,
      location: { reload() {} },
      Event: class {},
      CustomEvent: class {},
      localStorage: {
        getItem() {
          return null
        },
        setItem() {},
      },
      navigator: {
        get globalPrivacyControl() {
          return state.gpc
        },
      },
      fetch: async (_url, opts) => {
        const op = opts.headers['x-ad-choice']
        if (op === 'grant' && state.prepare) {
          state.prepares = (state.prepares || 0) + 1
          if (state.prepare === 'once') state.prepare = false
          return { status: 428, ok: false }
        }
        if (op) actions.push(op)
        if (op === 'grant') {
          state.active = true
          if (state.dropGrant) throw Error('lost ACK')
        }
        if (op === 'withdraw') {
          if (state.dropWithdraw) throw Error('offline')
          state.active = false
        }
        if (!op && state.dropCheck) throw Error('no readback')
        return { ok: true, json: async () => ({ allowed: state.active }) }
      },
    })
    await listeners.DOMContentLoaded()
    const el = (id) => elements['d2-ad-' + id]
    return {
      yes: el('yes'),
      no: el('no'),
      status: el('status'),
      panel: el('panel'),
      on: () => window.d2AdsAllowed?.() ?? false,
    }
  }
  return { load, state, actions, jar }
}
test('lost Allow acknowledgement is revoked, never auto-granted, and can be retried', async () => {
  const { load, state, actions } = session()
  state.dropGrant = true
  let p = await load()
  await p.yes.onclick()
  assert.deepEqual(actions, ['grant', 'withdraw'])
  assert.equal(state.active, false)
  assert.equal(p.on(), false)
  assert.match(p.status.textContent, /confirm Allow/)
  assert.equal(p.yes.disabled, false)
  state.dropGrant = false
  p = await load()
  assert.equal(actions.length, 2)
  assert.equal(p.yes.textContent, 'Retry Allow')
  await p.yes.onclick()
  assert.equal(state.active, true)
  assert.equal(p.panel.hidden, true)
})
test('uncertain grant cleanup survives navigation and precedes a new Allow', async () => {
  const { load, state, actions } = session()
  state.dropCheck = state.dropWithdraw = true
  let p = await load()
  await p.yes.onclick()
  assert.equal(p.on(), false)
  p = await load()
  await p.yes.onclick()
  assert.equal(actions.filter((a) => a === 'grant').length, 1)
  assert.equal(p.yes.disabled, false)
  state.dropWithdraw = state.dropCheck = false
  await p.yes.onclick()
  assert.deepEqual(actions.slice(-2), ['withdraw', 'grant'])
  assert.equal(p.panel.hidden, true)
})
test('withdrawal failure remains visible and blocked until retry succeeds', async () => {
  const { load, state } = session()
  let p = await load()
  await p.yes.onclick()
  state.dropWithdraw = true
  await p.no.onclick()
  assert.equal(p.on(), false)
  p = await load()
  assert.equal(p.yes.disabled, true)
  assert.equal(p.no.textContent, 'Retry withdrawal')
  assert.equal(p.panel.hidden, false)
  state.dropWithdraw = false
  await p.no.onclick()
  assert.equal(state.active, false)
  assert.equal(p.panel.hidden, true)
})
test('GPC blocks retry and never permits a new grant', async () => {
  const { load, state, actions } = session()
  state.dropGrant = true
  await (await load()).yes.onclick()
  state.dropGrant = false
  state.gpc = true
  const p = await load()
  await p.yes.onclick()
  assert.equal(p.yes.disabled, true)
  assert.equal(p.on(), false)
  assert.deepEqual(actions, ['grant', 'withdraw'])
})

test('a first Allow must establish its cleanup credential, with only one retry', async () => {
  for (const mode of ['once', 'blocked']) {
    const { state, load, actions } = session()
    state.prepare = mode
    const p = await load()
    await p.yes.onclick()
    assert.equal(state.prepares, mode === 'once' ? 1 : 2)
    assert.equal(state.active, mode === 'once')
    assert.deepEqual(actions, mode === 'once' ? ['grant'] : ['withdraw'])
  }
})
