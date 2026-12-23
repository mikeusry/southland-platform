import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { ProductVariant } from '@southland/shopify-storefront'
import { d2QuartPrice, portVaultPlan } from './portD2Buying'
import { buildCommercialQuoteDetails, type HouseQuote } from './commercialQuoteDetails'

const pack = (sku: string, amount: string, availableForSale = true) =>
  ({
    id: sku,
    sku,
    title: sku,
    availableForSale,
    price: { amount, currencyCode: 'USD' },
  }) as ProductVariant

test('PORT standard-vault plan calculates label volume and selected merchandise totals', () => {
  const items = [
    pack('port-2.5g', '94.15'),
    pack('PORT-2x2.5G-Case', '179.10'),
    pack('PORT-1G', '41'),
  ]
  for (const [input, product, water, count] of [
    ['1', 2.5, 15, 1],
    ['2', 5, 30, 2],
    ['99', 247.5, 1485, 1],
    ['100', 250, 1500, 2],
  ] as const) {
    const result = portVaultPlan(input, items)!
    assert.equal(result.productGallons, product)
    assert.equal(result.waterGallons, water)
    assert.equal(result.choices.length, count)
  }
  assert.deepEqual(
    portVaultPlan('2', items)!.choices.map((c) => [c.variant.id, c.count, c.subtotal.amount]),
    [
      ['port-2.5g', 2, '188.30'],
      ['PORT-2x2.5G-Case', 1, '179.10'],
    ]
  )
  assert.deepEqual(
    portVaultPlan('10', items)!.choices.map((c) => [c.count, c.subtotal.amount]),
    [
      [10, '941.50'],
      [5, '895.50'],
    ]
  )
  for (const invalid of ['', '0', '-1', '1.5', '101', 'Infinity', 'NaN'])
    assert.equal(portVaultPlan(invalid, items), null)
  assert.equal(
    portVaultPlan('2', [pack('PORT-2.5G', '94', false), pack('PORT-2X2.5G-CASE', '179')])?.choices
      .length,
    1
  )
  assert.deepEqual(portVaultPlan('1', [pack('PORT-1G', '41'), pack('PORT-2.5G', '')])?.choices, [])
})

test('D2 per-quart merchandise price follows actual selected SKU and price', () => {
  for (const [sku, total, expected] of [
    ['BSI-D2-1Q-Bottle', '34', '34.00'],
    ['BSI-D2-4x1Q-Case', '75', '18.75'],
    ['BSI-D2-4x1Q-Case', '75.02', '18.76'],
    ['BSI-D2-12X1Q-CASE', '163', '13.58'],
    ['BSI-D2-5G-PAIL-SPIGOT', '162', '8.10'],
  ])
    assert.deepEqual(d2QuartPrice(pack(sku, total)), { amount: expected, currencyCode: 'USD' })
  assert.equal(d2QuartPrice(pack('BSI-D2-WIPES', '34')), null)
  assert.equal(d2QuartPrice(pack('BSI-D2-1Q-Bottle', '')), null)
})

test('PORT and D2 quote payload preserves selected merchandise and operations context', () => {
  const payload = new FormData()
  for (const [key, value] of Object.entries({
    delivery_zip: '30301',
    operation: 'Two locations',
    application: 'Standard treatment',
    dealer: 'Existing supplier',
    recurring: 'Quarterly',
    timing: 'January',
  }))
    payload.set(key, value)
  const selected: HouseQuote = {
    kind: 'port',
    variantId: 'variant-42',
    sku: 'PORT-2X2.5G-CASE',
    pack: '5 Gallon Case',
    quantity: 2,
    price: '$179.00',
  }
  for (const kind of ['port', 'd2'] as const) {
    const message = buildCommercialQuoteDetails({ ...selected, kind }, payload)
    for (const text of [
      'Commercial delivered quote requested: ' + kind,
      'Selected pack: 5 Gallon Case',
      'SKU: PORT-2X2.5G-CASE',
      'Variant: variant-42',
      'Selected quantity: 2',
      'Displayed pack price: $179.00',
      'Delivery ZIP: 30301',
      'Operation details: Two locations',
      'Intended application: Standard treatment',
      'Existing dealer/source: Existing supplier',
      'Recurring requirement: Quarterly',
      'Requested timing: January',
    ])
      assert.ok(message.includes(text), text)
    assert.ok(!message.includes('Number of houses'))
  }
  payload.set('houses', '4')
  payload.set('water_use', '600')
  const poultry = buildCommercialQuoteDetails({ ...selected, kind: 'bob' }, payload)
  assert.match(poultry, /House quote requested\./)
  assert.match(poultry, /Number of houses: 4/)
  assert.match(poultry, /Water use \(if known\): 600/)
  assert.ok(!poultry.includes('Operation details'))
  assert.equal(buildCommercialQuoteDetails(undefined, payload), '')
})

test('both product pages wire compact purchasing, tested calculation and quote payload into existing entry points', () => {
  const page = readFileSync(new URL('../pages/products/[handle].astro', import.meta.url), 'utf8')
  const atc = readFileSync(
    new URL('../components/product/AddToCartButton.tsx', import.meta.url),
    'utf8'
  )
  const quote = readFileSync(
    new URL('../components/product/TalkToRep.tsx', import.meta.url),
    'utf8'
  )
  assert.match(page, /const isPort = product.handle === 'holding-tank-treatment'/)
  assert.match(page, /const isSouthlandD2 = product.handle === 'alpet-d2-surface-sanitizer'/)
  assert.match(page, /const compactBuying =\s+.*isPort.*isSouthlandD2/)
  assert.match(page, /: isRevival\s*\? 'Revival'\s*:\s*displayTitle/)
  assert.match(page, /commercialQuoteKind=\{quoteKind\}/)
  assert.match(page, /id="port-application"/)
  assert.match(page, /id="d2-application"/)
  const d2Content = readFileSync(
    new URL('../content/products/alpet-d2-surface-sanitizer.mdx', import.meta.url),
    'utf8'
  )
  assert.match(d2Content, /Kills bacteria on contact/)
  assert.match(d2Content, /value: "<60s"/)
  assert.match(d2Content, /Same EPA-registered formula/)
  assert.match(page, /073232-00001-20200421\.pdf/)
  assert.match(page, /Alpet-D2-SDS-2026\.pdf/)
  assert.match(atc, /portVaultPlan\(vaults, variants\)/)
  assert.match(atc, /d2QuartPrice\(selectedVariant\)/)
  assert.match(atc, /handleGuideChoice\(variant.id, count\)/)
  assert.match(quote, /buildCommercialQuoteDetails\(houseQuote, fd\)/)
  for (const name of ['operation', 'application', 'dealer', 'recurring', 'delivery_zip'])
    assert.ok(quote.includes('name="' + name + '"'))
})
