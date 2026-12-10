/**
 * Checkout link click, shared by the cart page and the PDP add-to-cart panel.
 *
 * Order matters: record begin_checkout, then stamp the stored Google click on
 * the cart before leaving for shop.southlandorganics.com. A tracking error must
 * never skip the stamp: if it threw before preventDefault, the browser would
 * follow the plain href and the click id would not reach the order.
 */

import type { Cart } from '@southland/shopify-storefront'

export interface CheckoutClickEvent {
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  button: number
  preventDefault: () => void
}

export interface CheckoutLinkDeps {
  track: (lines: Cart['lines'], totalAmount: string, currency?: string) => void
  goToCheckout: (
    fallbackUrl: string,
    navigate: (url: string) => void,
    cart?: Cart | null
  ) => Promise<void>
  navigate: (url: string) => void
}

export function handleCheckoutLinkClick(
  event: CheckoutClickEvent,
  cart: Cart,
  deps: CheckoutLinkDeps
): void {
  try {
    deps.track(cart.lines, cart.cost.totalAmount.amount, cart.cost.totalAmount.currencyCode)
  } catch (err) {
    console.error('[checkout] begin_checkout tracking failed:', err)
  }
  // New tab / window: let the browser open the link as-is.
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
    return
  }
  event.preventDefault()
  void deps.goToCheckout(cart.checkoutUrl, deps.navigate, cart)
}

/** "Torched All-Natural Weed Killer (1 Gallon)", "2 × Torched ... (2.5 Gallon)". */
export function addedToCartLabel(
  productTitle: string,
  variantTitle: string | null | undefined,
  quantity: number,
  hasMultipleVariants: boolean
): string {
  const size =
    hasMultipleVariants && variantTitle && variantTitle !== 'Default Title'
      ? ` (${variantTitle})`
      : ''
  return `${quantity > 1 ? `${quantity} × ` : ''}${productTitle}${size}`
}
