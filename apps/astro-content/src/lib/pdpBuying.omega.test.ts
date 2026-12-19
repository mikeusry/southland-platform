import assert from 'node:assert/strict'
import { test } from 'node:test'
import { omegaAmounts, omegaPackSelection } from './omegaSizing'
import type { LawnSizeVariant } from './lawnPackSizing'

const variants: LawnSizeVariant[] = [
  ['29491709739106', '2.5 Gallon', '113'],
  ['29491709706338', '1 Gallon', '51'],
  ['42543711158517', 'Sprayer Quart', '19'],
  ['42543718007029', 'Quart', '18'],
  ['44406345662709', '2x2.5 Gallon Case', '218'],
  ['44406346514677', '4x1 Gallon Case', '196'],
].map(([id, title, amount]) => ({
  id: `gid://shopify/ProductVariant/${id}`,
  title,
  availableForSale: true,
  price: { amount, currencyCode: 'USD' },
}))

const near = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 0.0001, `${actual} != ${expected}`)

test('tank volume uses published slurry ratio and optimizes live gallon and case packs', () => {
  for (const [volume, ounces, cost, label] of [
    [500, 128, 51, '1 Gallon'],
    [1250, 320, 113, '2.5 Gallon'],
    [2000, 512, 196, '4x1 Gallon Case'],
    [2500, 640, 218, '2x2.5 Gallon Case'],
  ] as const) {
    const result = omegaAmounts('tank', volume)!
    assert.equal(result.first, ounces)
    assert.equal(result.season, null)
    const selection = omegaPackSelection(result.first, variants, true)!
    assert.equal(selection.cost, cost)
    assert.deepEqual(
      selection.packs.map((p) => [p.label, p.quantity]),
      [[label, 1]]
    )
    assert.equal(selection.excess, 0)
  }
  const manual = omegaAmounts('tank', 1250.5)!
  near(manual.first, 320.128)
  assert.equal(omegaPackSelection(manual.first, variants, true)?.cost, 131)
})

test('lawn application uses the label amount and shows separate lawn-program range', () => {
  const result = omegaAmounts('lawn', 4000)!
  assert.equal(result.first, 32)
  assert.equal(result.rangeMin, 24)
  assert.equal(result.season, 128)
  const selection = omegaPackSelection(result.first, variants, true)!
  assert.equal(selection.cost, 18)
  assert.equal(selection.packs[0].variantGid, 'gid://shopify/ProductVariant/42543718007029')
  assert.equal(omegaPackSelection(result.season!, variants, true)?.cost, 51)
  const quarter = omegaAmounts('lawn', 10890)!
  near(quarter.first, 87.12)
  near(quarter.rangeMin!, 65.34)
  near(quarter.season!, 348.48)
  assert.equal(omegaPackSelection(quarter.first, variants, true)?.cost, 51)
  assert.equal(omegaPackSelection(quarter.season!, variants, true)?.cost, 131)
  assert.notEqual(omegaAmounts('tank', 4000)?.first, result.first)
})

test('new lawn sprayer selects a starter and refill; live price and stock govern selection', () => {
  const result = omegaAmounts('lawn', 5000)!
  const selection = omegaPackSelection(result.first, variants, false)!
  assert.equal(selection.cost, 37)
  assert.deepEqual(
    selection.packs.map((p) => [p.label, p.quantity]),
    [
      ['Sprayer Quart', 1],
      ['Quart', 1],
    ]
  )
  assert.equal(selection.excess, 24)
  assert.equal(
    omegaPackSelection(
      result.first,
      variants.filter((v) => v.title !== 'Sprayer Quart'),
      false
    ),
    null
  )
  const discounted = variants.map((v) =>
    v.title === '1 Gallon' ? { ...v, price: { amount: '15', currencyCode: 'USD' } } : v
  )
  assert.equal(omegaPackSelection(32, discounted, true)?.cost, 15)
  assert.equal(
    omegaPackSelection(
      512,
      variants.filter((v) => v.title === '4x1 Gallon Case'),
      true
    )?.cost,
    196
  )
  assert.equal(omegaPackSelection(0, variants, true), null)
  assert.equal(omegaAmounts('lawn', Infinity), null)
  assert.equal(omegaAmounts('tank', -1), null)
})
