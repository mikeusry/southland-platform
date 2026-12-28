import { test } from 'node:test'
import assert from 'node:assert/strict'
import { trackBeginCheckout } from './ecommerce-events'
test('one 24-unit line produces a $912 checkout tied to the cart', () => {
  const events: Record<string, unknown>[] = []
  const id = '11111111-1111-4111-8111-111111111111'
  Object.assign(globalThis, {
    window: {
      dataLayer: [],
      pdPixel: { track: (_type: string, event: Record<string, unknown>) => events.push(event) },
    },
    localStorage: { getItem: (k: string) => (k === '_nexus_cid' ? id : null) },
  })
  try {
    trackBeginCheckout(
      [
        {
          id: 'line',
          quantity: 24,
          cost: { totalAmount: { amount: '912' } },
          merchandise: {
            id: 'variant',
            title: '800g',
            price: { amount: '38' },
            product: { title: 'Catalyst', handle: 'catalyst' },
          },
        },
      ],
      '912'
    )
    assert.equal(events[0].nexus_cart_id, id)
    assert.equal(events[0].order_value, 912)
    assert.equal(events[0].order_item_count, 24)
    assert.equal(events[0].product_quantity, 24)
  } finally {
    Reflect.deleteProperty(globalThis, 'window')
    Reflect.deleteProperty(globalThis, 'localStorage')
  }
})
