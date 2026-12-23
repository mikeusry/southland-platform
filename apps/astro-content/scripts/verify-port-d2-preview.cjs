// Run with Playwright available in Node's module path and CRO_PREVIEW_URL set to the exact preview.
// All test lead/cart mutations are intercepted; no test customer records are created.
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const B = process.env.CRO_PREVIEW_URL
if (!B) throw new Error('Set CRO_PREVIEW_URL to the exact preview URL')
;(async () => {
  const b = await chromium.launch({
    ...(process.env.CHROME_EXECUTABLE ? { executablePath: process.env.CHROME_EXECUTABLE } : {}),
    headless: true,
  })
  try {
    const c = await b.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })
    let leads = []
    let fail = true
    await c.route('**/*', async (r) => {
      const q = r.request()
      if (q.url().includes('/api/leads') && q.method() === 'POST') {
        leads.push(q.postDataJSON())
        return r.fulfill({
          status: fail ? 503 : 200,
          contentType: 'application/json',
          headers: { 'Access-Control-Allow-Origin': '*' },
          body: JSON.stringify(fail ? { ok: false } : { ok: true, lead_id: 'local-fixture' }),
        })
      }
      if (q.method() === 'OPTIONS')
        return r.fulfill({
          status: 204,
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST,GET,OPTIONS',
            'Access-Control-Allow-Headers': 'content-type',
          },
        })
      if (
        /google-analytics|googletagmanager|doubleclick|facebook\.com\/tr|sentry\.io|customer\.io/.test(
          q.url()
        )
      )
        return r.abort()
      if (!['GET', 'HEAD'].includes(q.method()) && !q.url().includes('/graphql.json'))
        return r.abort()
      if (/\bmutation\b/i.test(q.postData() || '')) return r.abort()
      return r.continue()
    })
    let p = await c.newPage()
    for (const [handle, name] of [
      ['holding-tank-treatment', 'PORT'],
      ['alpet-d2-surface-sanitizer', 'Alpet D2'],
    ]) {
      for (const width of [375, 390, 430]) {
        await p.setViewportSize({ width, height: 844 })
        let r = await p.goto(B + '/products/' + handle + '/', { waitUntil: 'domcontentloaded' })
        assert.equal(r.status(), 200)
        await p.waitForFunction(
          () => document.querySelector('#pdp-atc astro-island')?.hasAttribute('ssr') === false
        )
        const atc = p.locator('#pdp-atc')
        const box = await atc
          .getByRole('button', { name: 'Add to Cart', exact: true })
          .boundingBox()
        assert(box.y + box.height <= 844, JSON.stringify(box))
        assert.equal(
          await p.locator('h1').first().innerText(),
          handle === 'holding-tank-treatment'
            ? "The vault toilet doesn't have to smell."
            : "Biosecurity that doesn't slow you down"
        )
        console.log('PASS', name, width, Math.round(box.y + box.height))
      }
      const a = p.locator('#pdp-atc')
      const variants =
        handle === 'holding-tank-treatment'
          ? [
              ['Quart', '18'],
              ['1 Gallon', '41'],
              ['2.5 Gallon', '94'],
              ['4x1 Gallon Case', '156'],
              ['2x2.5 Gallon Case', '179'],
            ]
          : [
              ['1 Quart', '34'],
              ['4 x 1 Quart Case', '75'],
              ['12 x 1 Quart Case', '162'],
              ['5 Gallon Pail with Spigot', '162'],
            ]
      for (const [label, price] of variants) {
        const v = a
          .locator('button[aria-pressed]')
          .filter({ hasText: new RegExp('^' + label.replaceAll('.', '\\.') + '\\s*\\$') })
        await v.click()
        assert.equal(await v.getAttribute('aria-pressed'), 'true')
        assert.match(await a.innerText(), new RegExp('\\$' + price + '\\.00'))
      }
      console.log('PASS all packs', name)
      if (handle === 'holding-tank-treatment') {
        await a.getByText('Plan standard vault treatments', { exact: true }).click()
        let f = a.getByLabel('Number of 1,000-gallon vaults to treat')
        for (const n of ['', '0', '-1', '1.5', '101']) {
          await f.fill(n)
          assert.equal(await a.getByRole('button', { name: /Choose [0-9]/ }).count(), 0)
        }
        for (const [n, count] of [
          ['1', 1],
          ['2', 2],
          ['99', 1],
          ['100', 2],
          ['02', 2],
        ]) {
          await f.fill(n)
          assert.equal(await a.getByRole('button', { name: /Choose [0-9]/ }).count(), count)
          assert.match(
            await a.innerText(),
            new RegExp(
              String(Number(n) * 2.5) +
                ' gallons of PORT and ' +
                String(Number(n) * 15) +
                ' gallons of water'
            )
          )
        }
        await f.fill('2')
        assert.match(await a.innerText(), /5 gallons of PORT and 30 gallons of water/)
        await a.getByRole('button', { name: /Choose 1 × 2x2.5 Gallon Case/ }).click()
        assert.match(
          await a.locator('button[aria-pressed="true"]').innerText(),
          /2x2.5 Gallon Case/
        )
        await f.fill('0')
        assert.equal(await a.getByRole('button', { name: /Choose [0-9]/ }).count(), 0)
        console.log('PASS PORT calculator')
      } else {
        assert.match(
          await p.locator('main[data-pdp-tier]').innerText(),
          /Kills E\. coli, Salmonella, Listeria, and Staph on contact/
        )
        assert.ok(
          await p
            .locator('#d2-application')
            .getByRole('link', { name: 'EPA master label' })
            .isVisible()
        )
        assert.match(await a.innerText(), /\$8.10\/qt equivalent/)
        console.log('PASS D2 label and unit price')
      }
      await a.getByRole('button', { name: 'Get a delivered commercial quote' }).click()
      const form = a.locator('form')
      for (const [n, v] of Object.entries({
        first_name: 'Local',
        last_name: 'Test',
        email: 'local@example.invalid',
        phone: '5550100000',
        company: 'Fixture',
        delivery_zip: '30301',
        operation: 'Two sites/units',
        dealer: 'Existing supplier',
        recurring: 'Quarterly',
        timing: 'Next month',
        message: 'Fixture only',
      })) {
        await form.locator('[name="' + n + '"]').fill(v)
      }
      await form
        .locator('[name="application"]')
        .selectOption(
          handle === 'holding-tank-treatment'
            ? 'Standard vault treatment'
            : 'Food-contact sanitizing'
        )
      fail = true
      await form.getByRole('button', { name: 'Request delivered quote' }).click()
      await form.getByRole('alert').waitFor()
      fail = false
      await form.getByRole('button', { name: 'Request delivered quote' }).click()
      await a.getByText('Quote request received', { exact: true }).waitFor()
      let last = JSON.stringify(leads.at(-1))
      assert(last.includes('Two sites/units'))
      assert(last.includes('Existing supplier'))
      assert(last.includes('30301'))
      assert(
        last.includes(
          handle === 'holding-tank-treatment'
            ? 'Standard vault treatment'
            : 'Food-contact sanitizing'
        )
      )
      assert(
        last.includes(
          handle === 'holding-tank-treatment'
            ? 'Commercial delivered quote requested: port'
            : 'Commercial delivered quote requested: d2'
        )
      )
      console.log('PASS intercepted failure/retry/acknowledgment', name)
    }
    await p.goto(B + '/products/alpet-d2-surface-sanitizer/?variant=37843940016316')
    await p.locator('#pdp-atc').waitFor()
    assert.match(
      await p.locator('#pdp-atc button[aria-pressed="true"]').innerText(),
      /1 Quart.*34/s
    )
    console.log('PASS deep link')
    await p.goto(B + '/blog/17989164-vault-toilets-a-step-up-from-the-pit/')
    assert(await p.getByRole('link', { name: /see PORT treatment directions/ }).isVisible())
    console.log('PASS article link')
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
