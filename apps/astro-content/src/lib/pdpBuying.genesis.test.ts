import assert from 'node:assert/strict'
import { test } from 'node:test'
import { genesisAmounts, genesisPackSelection } from './genesisSizing'
import type { LawnSizeVariant } from './genesisSizing'
import { calculateResult } from './appRateUtils'

const variants: LawnSizeVariant[] = [
  ['14943159428', '2.5 Gallon', '92'],
  ['14943159364', '1 Gallon', '46'],
  ['14943136068', 'Sprayer Quart', '20'],
  ['17534092676', 'Quart', '19'],
  ['44405749383413', '2x2.5 Gallon Case', '184'],
  ['44405752463605', '4x1 Gallon Case', '176'],
].map(([id, title, amount]) => ({
  id: `gid://shopify/ProductVariant/${id}`,
  title,
  availableForSale: true,
  price: { amount, currencyCode: 'USD' },
}))

const near = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 0.0001, `${actual} != ${expected}`)

test('established quarter acre uses the lawn-program midpoint and live quart price', () => {
  const amounts = genesisAmounts(10890, 'residential')!
  near(amounts.first, 38.115)
  near(amounts.rangeMin, 32.67)
  near(amounts.rangeMax, 43.56)
  const pack = genesisPackSelection(amounts.first, variants, true)!
  assert.equal(pack.cost, 38)
  near(pack.excess, 25.885)
  assert.deepEqual(
    pack.packs.map((p) => [p.variantGid, p.quantity]),
    [['gid://shopify/ProductVariant/17534092676', 2]]
  )
})

test('new sprayer requires one attachment and refill; unavailable packs are never recommended', () => {
  const selection = genesisPackSelection(38.115, variants, false)!
  assert.equal(selection.cost, 39)
  assert.deepEqual(
    selection.packs.map((p) => [p.label, p.quantity]),
    [
      ['Sprayer Quart', 1],
      ['Quart', 1],
    ]
  )
  assert.equal(
    genesisPackSelection(
      5,
      variants.filter((v) => v.title !== 'Sprayer Quart'),
      false
    ),
    null
  )
  const cheaperGallon = variants.map((v) =>
    v.title === '1 Gallon' ? { ...v, price: { amount: '34', currencyCode: 'USD' } } : v
  )
  assert.equal(genesisPackSelection(38.115, cheaperGallon, true)?.packs[0].label, '1 Gallon')
})

test('season compares three and four applications and doubles only the first two on depleted soil', () => {
  const established = genesisAmounts(10890, 'residential')!
  near(established.seasonMin, 114.345)
  near(established.seasonMax, 152.46)
  assert.equal(genesisPackSelection(established.seasonMin, variants, true)?.cost, 46)
  assert.equal(genesisPackSelection(established.seasonMax, variants, true)?.cost, 65)
  const depleted = genesisAmounts(10890, 'new-construction')!
  near(depleted.first, 76.23)
  near(depleted.seasonMin, 190.575)
  near(depleted.seasonMax, 228.69)
  assert.equal(genesisAmounts(0, 'residential'), null)
  assert.equal(genesisAmounts(Infinity, 'residential'), null)
})

test('existing calculator correctly describes one depleted application and applies label commercial rate', () => {
  const depleted = calculateResult('genesis', 'new-construction', 10890, 'sqft', 20)!
  near(depleted.application.totalNeeded, 56.23)
  assert.equal(depleted.application.scope, 'single_application')
  assert.match(depleted.application.rateRange!.label, /Lawn-program starting range/)
  const commercial = calculateResult('genesis', 'golf-sports', 1, 'acres')!
  near(commercial.application.totalNeeded, 348.48)
  assert.match(commercial.application.rateRange!.label, /4–12 oz per 1,000 sq ft/)
  assert.equal(commercial.purchase?.estimatedCost, 111)
  const onHand = calculateResult('genesis', 'residential', 10890, 'sqft', 39)!
  assert.equal(onHand.sufficientOnHand, true)
  assert.deepEqual(onHand.cartLines, [])
})

test('live cases participate in pack selection and cover unavailable individual sizes', () => {
  const selection = genesisPackSelection(512, variants, true)!
  assert.equal(selection.cost, 176)
  assert.equal(selection.excess, 0)
  assert.deepEqual(
    selection.packs.map((p) => [p.label, p.quantity]),
    [['4x1 Gallon Case', 1]]
  )
  const onlyCase = variants.filter((v) => v.title === '2x2.5 Gallon Case')
  assert.equal(genesisPackSelection(100, onlyCase, true)?.cost, 184)
})
