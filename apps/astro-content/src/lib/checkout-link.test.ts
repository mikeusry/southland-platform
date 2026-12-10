import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { Cart } from '@southland/shopify-storefront'
import {
  addedToCartLabel,
  handleCheckoutLinkClick,
  type CheckoutClickEvent,
  type CheckoutLinkDeps,
} from './checkout-link'

/**
 * The PDP add-to-cart panel's Checkout link and the cart page's checkout link
 * must take the same path: track, then stamp the Google click, then leave.
 */

const CART = {
  id: 'gid://shopify/Cart/1',
  checkoutUrl: 'https://shop.southlandorganics.com/cart/c/abc',
  lines: [],
  cost: { totalAmount: { amount: '74.0', currencyCode: 'USD' } },
} as unknown as Cart

function click(overrides: Partial<CheckoutClickEvent> = {}) {
  let prevented = false
  const event: CheckoutClickEvent = {
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    button: 0,
    preventDefault: () => {
      prevented = true
    },
    ...overrides,
  }
  return { event, prevented: () => prevented }
}

function deps(trackThrows = false) {
  const calls: string[] = []
  const d: CheckoutLinkDeps = {
    track: (_lines, total, currency) => {
      calls.push(`track:${total}:${currency}`)
      if (trackThrows) throw new Error('pixel down')
    },
    goToCheckout: async (fallbackUrl, _navigate, cart) => {
      calls.push(`stamp:${fallbackUrl}:${cart?.id}`)
    },
    navigate: () => {},
  }
  return { d, calls }
}

test('plain click tracks, then stamps and leaves through goToCheckout', () => {
  const { event, prevented } = click()
  const { d, calls } = deps()
  handleCheckoutLinkClick(event, CART, d)
  assert.equal(prevented(), true)
  assert.deepEqual(calls, [
    'track:74.0:USD',
    'stamp:https://shop.southlandorganics.com/cart/c/abc:gid://shopify/Cart/1',
  ])
})

test('a tracking error still stamps the Google click before checkout', () => {
  const { event, prevented } = click()
  const { d, calls } = deps(true)
  const priorError = console.error
  console.error = () => {}
  try {
    handleCheckoutLinkClick(event, CART, d)
  } finally {
    console.error = priorError
  }
  assert.equal(prevented(), true)
  assert.equal(
    calls.at(-1),
    'stamp:https://shop.southlandorganics.com/cart/c/abc:gid://shopify/Cart/1'
  )
})

test('modifier or middle click opens the link as-is', () => {
  for (const o of [{ metaKey: true }, { ctrlKey: true }, { button: 1 }]) {
    const { event, prevented } = click(o)
    const { d, calls } = deps()
    handleCheckoutLinkClick(event, CART, d)
    assert.equal(prevented(), false)
    assert.deepEqual(calls, ['track:74.0:USD'])
  }
})

test('panel label names the product and size', () => {
  assert.equal(
    addedToCartLabel('Torched All-Natural Weed Killer', '1 Gallon', 1, true),
    'Torched All-Natural Weed Killer (1 Gallon)'
  )
  assert.equal(addedToCartLabel('Torched', '2.5 Gallon', 2, true), '2 × Torched (2.5 Gallon)')
  assert.equal(addedToCartLabel('Dog Spot', 'Default Title', 1, false), 'Dog Spot')
})

test('the panel Checkout and the cart page both use the shared handler; only Torched opts in', () => {
  const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
  const button = read('../components/product/AddToCartButton.tsx')
  assert.match(button, /data-testid="atc-confirmation"/)
  assert.match(button, /href=\{confirmedCart\.checkoutUrl\}[\s\S]{0,200}handleCheckoutLinkClick\(/)
  assert.match(read('../components/cart/CartPage.tsx'), /handleCheckoutLinkClick\(/)
  const page = read('../pages/products/[handle].astro')
  assert.match(page, /confirmOnAdd=\{product\.handle === 'torched-all-natural-weed-killer'\}/)
  assert.equal(page.match(/confirmOnAdd=/g)?.length, 1)
})
