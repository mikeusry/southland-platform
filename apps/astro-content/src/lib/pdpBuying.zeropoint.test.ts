import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildCommercialQuoteDetails } from './commercialQuoteDetails'
import { zeroPointEstimateInput } from './zeroPointEstimate'

test('ZeroPoint delivered quote preserves selected pack and recurring details', () => {
  const fd = new FormData()
  fd.set('delivery_zip', '30301')
  fd.set('recurring', 'two cases monthly')
  fd.set('dealer', 'existing dealer')
  const details = buildCommercialQuoteDetails(
    {
      kind: 'zeropoint',
      variantId: 'gid://shopify/ProductVariant/47304384643317',
      sku: 'ZeroPoint-2x2.5G-Case',
      pack: '2x2.5 Gallon Case',
      quantity: 2,
      price: '$99.00',
    },
    fd
  )
  assert.match(details, /Selected quantity: 2/)
  assert.match(details, /Recurring requirement: two cases monthly/)
  assert.match(details, /Existing dealer\/source: existing dealer/)
  assert.match(details, /Delivery ZIP: 30301/)
})

test('ZeroPoint rate request uses exact SKU, variant, quantity and subtotal', () => {
  const variant = {
    id: 'gid://shopify/ProductVariant/47304384643317',
    sku: 'ZeroPoint-2x2.5G-Case',
    price: { amount: '99', currencyCode: 'USD' },
  }
  assert.deepEqual(zeroPointEstimateInput(variant, 2, '30301'), {
    items: [{ sku: variant.sku, variantId: '47304384643317', quantity: 2, grams: 0 }],
    destinationZip: '30301',
    cartSubtotal: 198,
  })
  assert.equal(zeroPointEstimateInput(variant, 1, 'bad'), null)
  assert.equal(zeroPointEstimateInput(variant, 0, '30301'), null)
  assert.equal(zeroPointEstimateInput(variant, 1001, '30301'), null)
  assert.equal(zeroPointEstimateInput(variant, 1, '01234')?.destinationZip, '01234')
})
