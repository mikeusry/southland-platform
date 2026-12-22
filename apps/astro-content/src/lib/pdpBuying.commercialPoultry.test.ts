import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ProductVariant } from '@southland/shopify-storefront'
import { catalystWaterPlan, litterLifePlan } from './commercialPoultryPlan'
import { calculateResult } from './appRateUtils'
import { getProduct } from './appRateRules'

const variants = [
  { id: '1', sku: 'LL-1G', title: '1 Gallon', price: { amount: '31' }, availableForSale: true },
  { id: '2', sku: 'LL-2.5G', title: '2.5 Gallon', price: { amount: '73' }, availableForSale: true },
  {
    id: '3',
    sku: 'LL-2x2.5G-Case',
    title: '2x2.5G Case',
    price: { amount: '138' },
    availableForSale: true,
  },
  {
    id: '4',
    sku: 'LL-4x1G-Case',
    title: '4x1 Gallon Case',
    price: { amount: '116' },
    availableForSale: true,
  },
] as unknown as ProductVariant[]

test('label-verified Litter Life house quantities select exact case packs and price', () => {
  for (const [houses, area, subtotal, expected] of [
    [1, 6000, 93, [['1', 3]]],
    [1, 8000, 116, [['4', 1]]],
    [1, 20000, 276, [['3', 2]]],
    [
      1,
      25000,
      349,
      [
        ['3', 2],
        ['2', 1],
      ],
    ],
    [2, 20000, 552, [['3', 4]]],
  ] as const) {
    const plan = litterLifePlan(houses, area, 0, variants)!
    assert.equal(plan.concentrate, (houses * area) / 2000)
    assert.equal(plan.water, 9 * plan.concentrate)
    assert.equal(plan.subtotal, subtotal)
    assert.deepEqual(
      plan.lines.map((line) => [line.variant.id, line.quantity]),
      expected
    )
  }
  assert.equal(litterLifePlan(1, 20000, 0, variants)!.quoteOnly, false)
  assert.equal(litterLifePlan(2, 20000, 0, variants)!.quoteOnly, true)
})

test('Litter Life: on-hand, unavailable cases, stale/missing availability, large orders', () => {
  assert.equal(litterLifePlan(2, 20000, 20, variants)!.needed, 0)
  assert.equal(litterLifePlan(2, 20000, 25, variants)!.subtotal, 0)
  assert.equal(litterLifePlan(1, 20000, 5, variants)!.subtotal, 138)
  const withoutCase = variants.map((v) => ({ ...v, availableForSale: v.id !== '3' }))
  const fallback = litterLifePlan(1, 20000, 0, withoutCase)!
  assert(!fallback.lines.some((line) => line.variant.id === '3'))
  assert.equal(fallback.subtotal, 292)
  const looseOnly = variants.filter((v) => v.id === '1')
  assert.equal(litterLifePlan(2, 20000, 0, looseOnly)!.quoteOnly, true)
  assert.deepEqual(litterLifePlan(2, 20000, 0, looseOnly)!.lines, [])
  assert.equal(litterLifePlan(7, 20000, 0, variants)!.subtotal, null)
  assert.equal(litterLifePlan(1, 20000, 0, [])!.quoteOnly, true)
  assert.equal(litterLifePlan(0, 20000, 0, variants), null)
  assert.equal(litterLifePlan(1, 0, 0, variants), null)
  assert.equal(litterLifePlan(1, 20000, -1, variants), null)
  const changed = variants.map((v) =>
    v.id === '3' ? { ...v, price: { ...v.price, amount: '150' } } : v
  )
  assert.equal(litterLifePlan(1, 20000, 0, changed)!.subtotal, 292)
})

test('Catalyst commercial powder uses actual bag-label units, not bag mass', () => {
  assert.deepEqual(catalystWaterPlan(5, 'direct'), { method: 'direct', teaspoons: 1 })
  assert.deepEqual(catalystWaterPlan(10, 'direct'), { method: 'direct', teaspoons: 2 })
  assert.deepEqual(catalystWaterPlan(640, 'medicator'), {
    method: 'medicator',
    stockGallons: 5,
    batches: 1,
    preparedStock: 5,
    scoops: 2,
  })
  assert.deepEqual(catalystWaterPlan(320, 'medicator'), {
    method: 'medicator',
    stockGallons: 2.5,
    batches: 1,
    preparedStock: 5,
    scoops: 2,
  })
  assert.deepEqual(catalystWaterPlan(641, 'medicator'), {
    method: 'medicator',
    stockGallons: 641 / 128,
    batches: 2,
    preparedStock: 10,
    scoops: 4,
  })
  assert.equal(catalystWaterPlan(0, 'medicator'), null)
  assert.equal(catalystWaterPlan(Infinity, 'direct'), null)
  assert.equal(calculateResult('catalyst-poultry-vitamin', 'heat-stress', 4, 'houses'), null)
  assert.equal(getProduct('catalyst-poultry-vitamin')?.rates.length, 0)
  assert.equal(
    getProduct('poultry-litter-amendment')?.rates.some((rate) => rate.useCase === 'heavy-ammonia'),
    false
  )
})
