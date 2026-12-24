import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Cart, CartLine } from '@southland/shopify-storefront'
import { estimatedCartTotal, shippingEstimateRequest } from './shipping-estimate'

function makeLine(
  sku: string | null,
  id: string,
  weight: number,
  weightUnit: string,
  quantity = 1
) {
  return {
    quantity,
    merchandise: { sku, id, weight, weightUnit, requiresShipping: true },
    cost: { totalAmount: { amount: '43', currencyCode: 'USD' } },
  } as CartLine
}
function makeCart(lines: CartLine[], subtotal = '43'): Cart {
  return { lines, cost: { subtotalAmount: { amount: subtotal, currencyCode: 'USD' } } } as Cart
}

test('uses selected variant SKU, ID and converted actual weight for one-item carts', () => {
  const line = makeLine('BOB-1G', 'gid://shopify/ProductVariant/13288245764', 10, 'POUNDS')
  assert.deepEqual(shippingEstimateRequest(makeCart([line]), '30622'), {
    items: [{ sku: 'BOB-1G', variantId: '13288245764', quantity: 1, grams: 4536 }],
    destinationZip: '30622',
    cartSubtotal: 43,
  })
})
test('same-quantity variant changes and subtotal changes produce different requests', () => {
  const one = makeCart([makeLine('BOB-1G', 'gid://shopify/ProductVariant/1', 10, 'POUNDS')])
  const two = makeCart([makeLine('BOB-2.5G', 'gid://shopify/ProductVariant/2', 24, 'POUNDS')])
  assert.notDeepEqual(shippingEstimateRequest(one, '30622'), shippingEstimateRequest(two, '30622'))
  assert.notDeepEqual(
    shippingEstimateRequest(one, '30622'),
    shippingEstimateRequest(makeCart(one.lines, '40'), '30622')
  )
})
test('uses an exact variant ID when SKU is absent; rejects missing identity and invalid ZIP', () => {
  const line = makeLine(null, 'gid://shopify/ProductVariant/1', 1, 'KILOGRAMS')
  assert.deepEqual(shippingEstimateRequest(makeCart([line]), '30622')?.items, [
    { sku: '1', variantId: '1', quantity: 1, grams: 1000 },
  ])
  assert.equal(
    shippingEstimateRequest(makeCart([makeLine(null, 'wrong-id', 1, 'KILOGRAMS')]), '30622'),
    null
  )
  assert.equal(shippingEstimateRequest(makeCart([line]), '3062'), null)
})

test('adds quoted parcel rates and zero-cost shipping to the merchandise subtotal', () => {
  assert.equal(estimatedCartTotal('102.00', 'USD', 13.41), 115.41)
  assert.equal(estimatedCartTotal('276.00', 'USD', 43.63), 319.63)
  assert.equal(estimatedCartTotal('49.95', 'USD', 0), 49.95)
  assert.equal(estimatedCartTotal('0.10', 'USD', 0.2), 0.3)
})

test('does not present an estimated total for unavailable or incompatible rates', () => {
  assert.equal(estimatedCartTotal('102.00', 'USD', undefined), null)
  assert.equal(estimatedCartTotal('102.00', 'CAD', 13.41), null)
  assert.equal(estimatedCartTotal('102.00', 'USD', -1), null)
  assert.equal(estimatedCartTotal('', 'USD', 0), null)
})
