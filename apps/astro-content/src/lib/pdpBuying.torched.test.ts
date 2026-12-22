import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getProduct } from './appRateRules'
import { calculateResult, optimizeContainers } from './appRateUtils'

const handle = 'torched-all-natural-weed-killer'
const product = getProduct(handle)!
const calculate = (gallons: number, onHand = 0) =>
  calculateResult(handle, 'concentrate', gallons, product.defaultUnit, onHand)!

for (const [gallons, ounces, extra] of [
  [2, 18, 110],
  [5, 45, 83],
]) {
  test(`${gallons} gallon preset uses water volume and shows concentrate remaining`, () => {
    const preset = product.presets.find((p) => p.area === gallons)!
    const result = calculateResult(handle, 'concentrate', preset.area, preset.unit)!
    assert.equal(result.application.totalNeeded, ounces)
    assert.match(result.application.rateLabel, /9 oz per gallon of water/)
    assert.match(result.application.scopeExplanation, /gallons of water/)
    assert.ok(result.application.calculationSteps[0].includes(`${gallons} gallons of water`))
    assert.equal(result.purchase?.excessAmount, extra)
    assert.equal(result.purchase?.excessUnit, 'oz')
    assert.equal(result.purchase?.estimatedCost, 74)
    assert.deepEqual(result.cartLines, [
      { variantGid: product.containers[0].variantGid, quantity: 1 },
    ])
  })
}

test('manual fractional volume and on-hand deduction', () => {
  assert.equal(calculate(2.5).application.totalNeeded, 22.5)
  assert.equal(calculate(2.5).purchase?.excessAmount, 105.5)
  assert.equal(calculate(5, 20).application.totalNeeded, 25)
  assert.equal(calculate(5, 20).purchase?.excessAmount, 103)
  for (const amount of [45, 50]) {
    const result = calculate(5, amount)
    assert.equal(result.sufficientOnHand, true)
    assert.equal(result.purchase, null)
    assert.deepEqual(result.cartLines, [])
  }
  assert.equal(calculateResult(handle, 'concentrate', 5, 'sqft'), null)
  assert.equal(calculate(0), null)
})

test('pack boundaries and prices use concentrate ounces', () => {
  for (const [ounces, cost, extra] of [
    [128, 74, 0],
    [129, 148, 127],
    [256, 148, 0],
    [257, 149, 63],
    [320, 149, 0],
    [321, 222, 63],
  ]) {
    const purchase = optimizeContainers(product, ounces, 'oz')!
    assert.equal(purchase.estimatedCost, cost, `${ounces} oz cost`)
    assert.equal(purchase.excessAmount, extra, `${ounces} oz excess`)
  }
  const result = calculate(30)
  assert.equal(result.purchase?.estimatedCost, 149)
  assert.deepEqual(result.cartLines, [
    { variantGid: product.containers[1].variantGid, quantity: 1 },
  ])
  assert.equal(calculate(30, 20).purchase?.estimatedCost, 148)
})

// The optimizer is shared by products whose rates use other measurement units.
test('gallon-based rates and weight-based packs retain their native quantities', () => {
  const probiotic = getProduct('poultry-probiotic')!
  const liquid = optimizeContainers(probiotic, 1, 'gal')!
  assert.equal(liquid.estimatedCost, 43)
  assert.equal(liquid.excessAmount, 0)
  assert.equal(liquid.excessUnit, 'oz')

  const sulfur = getProduct('soil-sulfur')!
  const weight = optimizeContainers(sulfur, 3, 'lb')!
  assert.equal(weight.estimatedCost, 24)
  assert.equal(weight.excessAmount, 2)
  assert.equal(weight.excessUnit, 'lbs')
})

test('gallon-based poultry recommendations convert multi-pack purchases to ounces', () => {
  const probiotic = calculateResult('poultry-probiotic', 'broiler-standard', 4, 'houses')!
  assert.equal(probiotic.application.totalNeeded, 1.8)
  assert.equal(probiotic.purchase?.estimatedCost, 86)
  assert.ok(Math.abs((probiotic.purchase?.excessAmount ?? 0) - 25.6) < 0.001)
  assert.deepEqual(probiotic.cartLines, [
    { variantGid: 'gid://shopify/ProductVariant/13288245764', quantity: 2 },
  ])

  const litterLife = calculateResult('poultry-litter-amendment', 'standard', 1, 'houses')!
  assert.equal(litterLife.application.totalNeeded, 10)
  assert.equal(litterLife.purchase?.estimatedCost, 276)
  assert.equal(litterLife.purchase?.excessAmount, 0)
  assert.deepEqual(litterLife.cartLines, [
    { variantGid: 'gid://shopify/ProductVariant/44406321840373', quantity: 2 },
  ])
})
