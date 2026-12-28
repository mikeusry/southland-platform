/**
 * CartPage — React island for the full cart experience.
 *
 * Fetches cart from Shopify on mount, displays line items with
 * quantity controls, remove buttons, and checkout redirect.
 */

import { useState, useEffect, useCallback, useRef, type MouseEvent } from 'react'
import type { Cart, CartLine } from '@southland/shopify-storefront'
import {
  getCart,
  goToCheckoutAfterStamp,
  updateCartLines,
  removeFromCart,
  countGallonItems,
  getCaseNudge,
} from '../../lib/cart'
import { trackViewCart, trackRemoveFromCart, trackBeginCheckout } from '../../lib/ecommerce-events'
import { handleCheckoutLinkClick } from '../../lib/checkout-link'
import { estimatedCartTotal, shippingEstimateRequest } from '../../lib/shipping-estimate'

const NEXUS_API = 'https://nexus.southlandorganics.com/api/public/shipping-estimate'
const SHIPPING_AT_CHECKOUT = 'Shipping options and price at checkout'

// ─── Shipping Estimate Types ────────────────────────────────────────────────

type Recommendation = 'proceed' | 'dealer_suggest' | 'dealer_redirect' | 'ltl_suggest'

interface NearbyDealer {
  name: string
  city: string
  state: string
  distance_miles: number
  phone: string | null
}

interface ShippingEstimate {
  estimate: {
    lowestRate: number
    serviceName?: string
    carrier: string
    packages: number
    totalWeightLb: number
  } | null
  analysis: {
    shippingPctOfCart: number
    recommendation: Recommendation
    reason: string
  }
  nearbyDealers: NearbyDealer[]
}

function formatPrice(amount: string, currencyCode = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currencyCode,
  }).format(Number(amount))
}

function CartLineItem({
  line,
  onUpdateQuantity,
  onRemove,
  updating,
}: {
  line: CartLine
  onUpdateQuantity: (lineId: string, quantity: number) => void
  onRemove: (lineId: string) => void
  updating: boolean
}) {
  const { merchandise } = line
  const image = merchandise.product.images[0] ?? null

  return (
    <div className="flex flex-wrap gap-4 border-b border-gray-200 py-6 last:border-b-0">
      {/* Product image */}
      <a href={`/products/${merchandise.product.handle}/`} className="flex-shrink-0">
        {image ? (
          <img
            src={image.url}
            alt={image.altText || merchandise.product.title}
            width={96}
            height={96}
            loading="lazy"
            className="h-24 w-24 rounded-md border border-gray-200 object-contain"
          />
        ) : (
          <div className="flex h-24 w-24 items-center justify-center rounded-md bg-gray-100">
            <svg
              className="h-8 w-8 text-gray-300"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
          </div>
        )}
      </a>

      {/* Line details */}
      <div className="flex min-w-[min(10rem,100%)] flex-1 flex-col">
        <div className="flex flex-wrap justify-between gap-x-2 gap-y-1">
          <div className="min-w-0 break-words">
            <a
              href={`/products/${merchandise.product.handle}/`}
              className="text-sm font-semibold text-gray-900 hover:text-brand-green-dark"
            >
              {merchandise.product.title}
            </a>
            {merchandise.title !== 'Default Title' && (
              <p className="mt-0.5 text-sm text-gray-500">{merchandise.title}</p>
            )}
          </div>
          <span className="text-sm font-semibold text-gray-900">
            {formatPrice(line.cost.totalAmount.amount, line.cost.totalAmount.currencyCode)}
          </span>
        </div>

        {/* Bundle attribute */}
        {line.attributes.some((a) => a.key === 'Case Bundle') && (
          <span className="mt-1 inline-block rounded bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700">
            Gallon Case Bundle
          </span>
        )}

        {/* Quantity + remove */}
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <div className="flex items-center rounded-md border border-gray-300">
            <button
              type="button"
              onClick={() => onUpdateQuantity(line.id, Math.max(1, line.quantity - 1))}
              disabled={updating || line.quantity <= 1}
              className="px-2.5 py-1.5 text-sm text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-40"
              aria-label="Decrease quantity"
            >
              -
            </button>
            <span className="min-w-[2.5rem] py-1.5 text-center text-sm font-medium">
              {line.quantity}
            </span>
            <button
              type="button"
              onClick={() => onUpdateQuantity(line.id, line.quantity + 1)}
              disabled={updating}
              className="px-2.5 py-1.5 text-sm text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-40"
              aria-label="Increase quantity"
            >
              +
            </button>
          </div>

          <button
            type="button"
            onClick={() => onRemove(line.id)}
            disabled={updating}
            className="text-sm text-gray-500 underline transition-colors hover:text-red-600 disabled:opacity-40"
          >
            Remove
          </button>

          {/* Per-unit price when qty > 1 */}
          {line.quantity > 1 && (
            <span className="text-xs text-gray-400">
              {formatPrice(merchandise.price.amount, merchandise.price.currencyCode)} each
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

function MobileCheckoutBar({
  cart,
  disabled,
  checkingOut,
  estimate,
  estimateLoading,
  estimateUnavailable,
  onEstimateShipping,
  onCheckout,
}: {
  cart: Cart
  disabled: boolean
  checkingOut: boolean
  estimate: ShippingEstimate | null
  estimateLoading: boolean
  estimateUnavailable: boolean
  onEstimateShipping?: () => void
  onCheckout: (event: MouseEvent) => void
}) {
  const barRef = useRef<HTMLDivElement>(null)
  const subtotal = cart.cost.subtotalAmount
  const needsFreight = estimate?.analysis.recommendation === 'ltl_suggest'
  const rate = needsFreight || estimateLoading || estimateUnavailable ? null : estimate?.estimate
  const acceptedRate =
    rate?.lowestRate === 0 && rate.carrier !== 'free' ? undefined : rate?.lowestRate
  const total = estimatedCartTotal(subtotal.amount, subtotal.currencyCode, acceptedRate)

  useEffect(() => {
    const bar = barRef.current
    if (!bar) return
    const root = document.documentElement
    const updateHeight = () => {
      root.style.setProperty('--mobile-cart-checkout-height', `${bar.offsetHeight}px`)
    }
    updateHeight()
    const observer = new window.ResizeObserver(updateHeight)
    observer.observe(bar)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--mobile-cart-checkout-height')
    }
  }, [])

  return (
    <div
      ref={barRef}
      data-mobile-cart-checkout
      className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white px-4 pt-3 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] md:hidden"
      style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="mb-2 text-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span className="font-medium text-gray-700">
            {total === null ? 'Subtotal' : 'Estimated total before tax'}
          </span>
          <strong className="font-semibold text-gray-900">
            {formatPrice(total === null ? subtotal.amount : String(total), subtotal.currencyCode)}
          </strong>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs text-gray-600">
          <span aria-live="polite">
            {estimateLoading
              ? 'Updating shipping estimate…'
              : needsFreight
                ? SHIPPING_AT_CHECKOUT
                : total !== null && rate
                  ? `Estimated shipping: ${formatPrice(String(rate.lowestRate), subtotal.currencyCode)} · final discounts and rate at checkout`
                  : estimateUnavailable || rate
                    ? SHIPPING_AT_CHECKOUT
                    : 'Shipping calculated at checkout'}
          </span>
          {onEstimateShipping && total === null && !estimateLoading && !needsFreight && (
            <button
              type="button"
              disabled={checkingOut}
              onClick={onEstimateShipping}
              className="min-h-11 font-medium text-brand-green-dark underline"
            >
              Estimate shipping
            </button>
          )}
        </div>
      </div>
      <a
        href={disabled ? undefined : cart.checkoutUrl}
        role="link"
        aria-disabled={disabled || undefined}
        aria-busy={checkingOut || undefined}
        tabIndex={disabled ? -1 : undefined}
        onClick={onCheckout}
        className="flex min-h-11 w-full items-center justify-center rounded-md bg-brand-green-dark px-4 py-2.5 text-center text-sm font-semibold text-white transition-colors hover:bg-green-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green-dark aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
      >
        <span aria-live="polite">{checkingOut ? 'Opening checkout…' : 'Continue to checkout'}</span>
      </a>
    </div>
  )
}

export default function CartPage() {
  const [cart, setCart] = useState<Cart | null>(null)
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState(false)
  const [cartError, setCartError] = useState<string | null>(null)
  const [checkingOut, setCheckingOut] = useState(false)
  const checkoutInFlight = useRef(false)

  // A quote belongs to a specific ZIP, cart composition and subtotal.
  const zipInputRef = useRef<HTMLInputElement>(null)
  const [zip, setZip] = useState('')
  const [submittedZip, setSubmittedZip] = useState('')
  const [retry, setRetry] = useState(0)
  const [quote, setQuote] = useState<{ key: string; result: ShippingEstimate | null } | null>(null)
  const hasShippableItems = cart?.lines.some((line) => line.merchandise.requiresShipping !== false)
  const estimateInput =
    cart && !updating && zip === submittedZip ? shippingEstimateRequest(cart, zip) : null
  const estimateKey = estimateInput ? JSON.stringify(estimateInput) : ''
  const activeQuote = quote?.key === estimateKey ? quote : null
  const shippingEstimate = activeQuote?.result ?? null
  const estimateLoading =
    (!!estimateKey && !activeQuote) || (updating && submittedZip === zip && zip.length === 5)
  const estimateUnavailable =
    submittedZip === zip && zip.length === 5 && !shippingEstimate?.estimate

  useEffect(() => {
    if (!estimateKey) return
    const controller = new AbortController()
    fetch(NEXUS_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: estimateKey,
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`Estimate failed (${res.status})`)
        return res.json() as Promise<ShippingEstimate>
      })
      .then((result) => {
        if (!controller.signal.aborted) setQuote({ key: estimateKey, result })
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          console.error('Shipping estimate failed:', error)
          setQuote({ key: estimateKey, result: null })
        }
      })
    return () => controller.abort()
  }, [estimateKey, retry])

  // Fetch cart on mount + fire view_cart
  useEffect(() => {
    getCart()
      .then((c) => {
        setCart(c)
        if (c && c.lines.length > 0) {
          trackViewCart(c.lines, c.cost.totalAmount.amount, c.cost.totalAmount.currencyCode)
        }
      })
      .catch((err) => console.error('Failed to fetch cart:', err))
      .finally(() => setLoading(false))
  }, [])

  // Listen for external cart-changed events (e.g. from AddToCartButton on PDP)
  useEffect(() => {
    function handleCartChanged(e: Event) {
      const detail = (e as CustomEvent).detail as Cart | null
      if (detail) setCart(detail)
    }
    window.addEventListener('cart-changed', handleCartChanged)
    return () => window.removeEventListener('cart-changed', handleCartChanged)
  }, [])

  const handleUpdateQuantity = useCallback(
    async (lineId: string, quantity: number) => {
      if (checkoutInFlight.current) return
      const line = cart?.lines.find((l) => l.id === lineId)
      const oldQty = line?.quantity ?? 0

      setUpdating(true)
      try {
        const updated = await updateCartLines([{ id: lineId, quantity }])
        if (updated) {
          setCart(updated)
          setCartError(null)
          // Track quantity change
          if (line && oldQty !== quantity) {
            const direction = quantity > oldQty ? 'increase' : 'decrease'
            window.dataLayer = window.dataLayer || []
            window.dataLayer.push({
              event: 'cart_quantity_change',
              item_id: line.merchandise.product.handle,
              item_name: line.merchandise.product.title,
              old_quantity: oldQty,
              new_quantity: quantity,
              direction,
              line_value: parseFloat(line.merchandise.price.amount) * quantity,
            })
            if (typeof window !== 'undefined' && (window as any).pdPixel) {
              ;(window as any).pdPixel.track('cart_quantity_change', {
                item_id: line.merchandise.product.handle,
                item_name: line.merchandise.product.title,
                old_quantity: oldQty,
                new_quantity: quantity,
                direction,
              })
            }
          }
        }
      } catch (err) {
        console.error('Failed to update quantity:', err)
        setCartError('Failed to update quantity. Please try again.')
        if (typeof window !== 'undefined' && (window as any).Sentry) {
          ;(window as any).Sentry.captureException(err)
        }
      } finally {
        setUpdating(false)
      }
    },
    [cart]
  )

  const handleRemove = useCallback(
    async (lineId: string) => {
      if (checkoutInFlight.current) return
      // Track before removing so we still have the line data
      const removedLine = cart?.lines.find((l) => l.id === lineId)
      if (removedLine) trackRemoveFromCart(removedLine)

      setUpdating(true)
      try {
        const updated = await removeFromCart([lineId])
        setCart(updated)
        setCartError(null)
      } catch (err) {
        console.error('Failed to remove item:', err)
        setCartError('Failed to remove item. Please try again.')
        if (typeof window !== 'undefined' && (window as any).Sentry) {
          ;(window as any).Sentry.captureException(err)
        }
      } finally {
        setUpdating(false)
      }
    },
    [cart]
  )

  // Both checkout links use the existing attribution/stamping flow. Block repeated
  // clicks while cart edits or the checkout navigation are in progress.
  const handleCartCheckout = (event: MouseEvent) => {
    if (!cart?.checkoutUrl || updating || checkoutInFlight.current) {
      event.preventDefault()
      return
    }
    const ordinaryClick =
      event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
    if (ordinaryClick) {
      checkoutInFlight.current = true
      setCheckingOut(true)
      setCartError(null)
    }
    handleCheckoutLinkClick(event, cart, {
      track: trackBeginCheckout,
      goToCheckout: async (fallbackUrl, navigate, currentCart) => {
        try {
          await goToCheckoutAfterStamp(fallbackUrl, navigate, currentCart)
        } catch (error) {
          checkoutInFlight.current = false
          setCheckingOut(false)
          setCartError('Could not open checkout. Please try again.')
          console.error('Checkout navigation failed:', error)
        }
      },
      navigate: (url) => window.location.assign(url),
    })
  }

  useEffect(() => {
    const resetCheckout = () => {
      checkoutInFlight.current = false
      setCheckingOut(false)
    }
    // The browser can restore the cart from its back-forward cache.
    window.addEventListener('pageshow', resetCheckout)
    return () => window.removeEventListener('pageshow', resetCheckout)
  }, [])

  // ─── Loading ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-brand-green-dark" />
          <p className="mt-3 text-sm text-gray-500">Loading your cart...</p>
        </div>
      </div>
    )
  }

  // ─── Empty cart ─────────────────────────────────────────────────────────────

  if (!cart || cart.lines.length === 0) {
    return (
      <div className="py-16 text-center">
        <svg
          className="mx-auto h-16 w-16 text-gray-300"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z"
          />
        </svg>
        <h2 className="mt-4 font-heading text-xl text-gray-900">Your cart is empty</h2>
        <p className="mt-2 text-sm text-gray-500">
          Browse our products and add something you love.
        </p>
        <a
          href="/products/"
          className="mt-6 inline-block rounded-md bg-brand-green-dark px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-green-800"
        >
          Browse Products
        </a>
      </div>
    )
  }

  // ─── Cart with items ────────────────────────────────────────────────────────

  const checkoutDisabled = updating || checkingOut || !cart.checkoutUrl
  const hasDiscount =
    cart.discountAllocations.length > 0 &&
    Number(cart.discountAllocations[0].discountedAmount.amount) > 0

  // Case bundle upsell logic
  const gallonCount = countGallonItems(cart)
  const caseNudge = getCaseNudge(gallonCount)
  const hasCaseBundle = gallonCount > 0 && gallonCount % 4 === 0

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
      {/* Error toast */}
      {cartError && (
        <div className="col-span-full mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <span>{cartError}</span>
          <button
            onClick={() => setCartError(null)}
            className="ml-4 text-red-600 hover:text-red-800"
            aria-label="Dismiss error"
          >
            &times;
          </button>
        </div>
      )}
      {/* Line items */}
      <div className="min-w-0 lg:col-span-2">
        <div className="divide-y-0">
          {cart.lines.map((line) => (
            <CartLineItem
              key={line.id}
              line={line}
              onUpdateQuantity={handleUpdateQuantity}
              onRemove={handleRemove}
              updating={updating || checkingOut}
            />
          ))}
        </div>

        {/* Case bundle upsell nudge — loose gallons that could complete a case */}
        {caseNudge && (
          <a
            href="/build-a-case/"
            className="mt-4 flex items-center gap-3 rounded-lg border-2 border-[#2C5234]/20 bg-gradient-to-r from-green-50 to-emerald-50 p-4 transition-all hover:border-[#2C5234]/40 hover:shadow-md"
          >
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[#2C5234] text-sm font-bold text-white">
              +{caseNudge.needed}
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold text-[#2C5234]">
                Add {caseNudge.needed} more gallon{caseNudge.needed !== 1 ? 's' : ''} to unlock case
                pricing
              </p>
              <p className="text-xs text-gray-600">
                Save on every gallon + ship as one case instead of {gallonCount + caseNudge.needed}
              </p>
            </div>
            <span className="text-sm font-semibold text-[#44883E]">Build a Case &rarr;</span>
          </a>
        )}

        {/* Case bundle savings confirmation */}
        {hasCaseBundle && hasDiscount && (
          <div className="mt-4 flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 p-4">
            <svg
              className="h-5 w-5 flex-shrink-0 text-[#44883E]"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <div>
              <p className="text-sm font-bold text-[#2C5234]">
                Case pricing applied — saving{' '}
                {formatPrice(
                  cart.discountAllocations[0].discountedAmount.amount,
                  cart.discountAllocations[0].discountedAmount.currencyCode
                )}
              </p>
              <p className="text-xs text-gray-600">
                Shipping as 1 case instead of {gallonCount} individual packages
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Order summary */}
      <div className="min-w-0 lg:col-span-1">
        <div className="sticky top-6 rounded-lg border border-gray-200 bg-gray-50 p-4 sm:p-6">
          <h2 className="font-heading text-lg text-gray-900">Order Summary</h2>

          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex flex-wrap justify-between gap-x-2">
              <dt className="text-gray-600">
                Subtotal ({cart.totalQuantity} {cart.totalQuantity === 1 ? 'item' : 'items'})
              </dt>
              <dd className="font-medium text-gray-900">
                {formatPrice(
                  cart.cost.subtotalAmount.amount,
                  cart.cost.subtotalAmount.currencyCode
                )}
              </dd>
            </div>

            {/* Discounts */}
            {hasDiscount && (
              <div className="flex flex-wrap justify-between gap-x-2 text-green-700">
                <dt>
                  Discount
                  {cart.discountCodes.length > 0 && (
                    <span className="ml-1 text-xs">({cart.discountCodes[0].code})</span>
                  )}
                </dt>
                <dd className="font-medium">
                  -
                  {formatPrice(
                    cart.discountAllocations[0].discountedAmount.amount,
                    cart.discountAllocations[0].discountedAmount.currencyCode
                  )}
                </dd>
              </div>
            )}

            {/* Optional ZIP estimate; checkout confirms actual service and final rate. */}
            {hasShippableItems ? (
              <div className="space-y-2">
                <div className="flex flex-wrap justify-between gap-x-2 text-gray-500">
                  <dt>Shipping</dt>
                  <dd className="text-right">
                    {estimateLoading ? (
                      <span className="inline-flex items-center gap-1.5 text-xs">
                        <span className="h-3 w-3 animate-spin rounded-full border-2 border-gray-300 border-t-brand-green-dark" />
                        Estimating...
                      </span>
                    ) : shippingEstimate?.analysis.recommendation === 'ltl_suggest' ? (
                      <span className="text-xs">{SHIPPING_AT_CHECKOUT}</span>
                    ) : shippingEstimate?.estimate ? (
                      <span className="font-medium text-gray-900">
                        {shippingEstimate.estimate.carrier === 'free'
                          ? 'Free shipping (estimated)'
                          : `~${formatPrice(String(shippingEstimate.estimate.lowestRate))}`}
                        <span className="block text-xs font-normal">
                          {shippingEstimate.estimate.serviceName ?? 'Estimated shipping'}
                        </span>
                      </span>
                    ) : estimateUnavailable ? (
                      <span className="text-xs">{SHIPPING_AT_CHECKOUT}</span>
                    ) : (
                      <span className="text-xs">Enter ZIP below</span>
                    )}
                  </dd>
                </div>

                {/* ZIP input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (!/^\d{5}$/.test(zip)) return
                    setQuote(null)
                    setSubmittedZip(zip)
                    setRetry((value) => value + 1)
                  }}
                  className="flex flex-wrap gap-2"
                >
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={5}
                    ref={zipInputRef}
                    data-cart-zip
                    placeholder="ZIP code"
                    aria-label="Delivery ZIP code"
                    value={zip}
                    onChange={(e) => {
                      const v = e.target.value.replace(/\D/g, '').slice(0, 5)
                      setZip(v)
                      setSubmittedZip('')
                      setQuote(null)
                    }}
                    className="min-w-0 flex-1 rounded border border-gray-300 px-3 py-1.5 text-sm text-gray-900 placeholder-gray-400 focus:border-brand-green-light focus:outline-none focus:ring-1 focus:ring-brand-green-light"
                  />
                  <button
                    type="submit"
                    disabled={zip.length !== 5 || estimateLoading}
                    className="whitespace-nowrap rounded bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-200 disabled:opacity-40"
                  >
                    Estimate
                  </button>
                </form>
                <p className="text-xs text-gray-500" aria-live="polite">
                  {shippingEstimate?.estimate &&
                    shippingEstimate.analysis.recommendation !== 'ltl_suggest' && (
                      <>
                        Estimated subtotal + shipping:{' '}
                        {formatPrice(
                          String(
                            Number(estimateInput?.cartSubtotal ?? cart.cost.subtotalAmount.amount) +
                              shippingEstimate.estimate.lowestRate
                          ),
                          cart.cost.subtotalAmount.currencyCode
                        )}{' '}
                        before final discounts and tax.{' '}
                      </>
                    )}
                  Final rate calculated at checkout.
                </p>
              </div>
            ) : (
              <div className="flex flex-wrap justify-between gap-x-2 text-gray-500">
                <dt>Shipping</dt>
                <dd>Calculated at checkout</dd>
              </div>
            )}

            {/* Recommendation banner */}
            {shippingEstimate && shippingEstimate.analysis.recommendation !== 'proceed' && (
              <div
                className={`rounded-md p-3 text-sm ${
                  shippingEstimate.analysis.recommendation === 'dealer_redirect'
                    ? 'bg-amber-50 text-amber-800'
                    : shippingEstimate.analysis.recommendation === 'ltl_suggest'
                      ? 'bg-blue-50 text-blue-800'
                      : 'bg-green-50 text-green-800'
                }`}
              >
                <p className="font-medium">
                  {shippingEstimate.analysis.recommendation === 'ltl_suggest'
                    ? 'Large order — freight shipping recommended'
                    : shippingEstimate.analysis.recommendation === 'dealer_redirect'
                      ? 'Check local dealer availability'
                      : 'Nearby dealer may have stock'}
                </p>
                <p className="mt-1 text-xs opacity-80">{shippingEstimate.analysis.reason}</p>

                {/* Nearby dealers */}
                {shippingEstimate.nearbyDealers.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {shippingEstimate.nearbyDealers.map((dealer) => (
                      <li key={dealer.name} className="text-xs">
                        <span className="font-medium">{dealer.name}</span>
                        {' — '}
                        {dealer.city}, {dealer.state} ({dealer.distance_miles} mi)
                        {dealer.phone && (
                          <a href={`tel:${dealer.phone}`} className="ml-1 underline">
                            {dealer.phone}
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                <a
                  href="/store-locator/"
                  className="mt-2 inline-block text-xs font-medium underline"
                >
                  Find all dealers
                </a>
              </div>
            )}

            <div className="border-t border-gray-200 pt-3">
              <div className="flex flex-wrap justify-between gap-x-2">
                <dt className="text-base font-semibold text-gray-900">Total</dt>
                <dd className="text-base font-semibold text-gray-900">
                  {formatPrice(cart.cost.totalAmount.amount, cart.cost.totalAmount.currencyCode)}
                </dd>
              </div>
            </div>
          </dl>

          {cart.totalQuantity >= 12 && (
            <p className="mt-4 text-sm">
              Buying in volume?{' '}
              <a className="underline" href="/contact/" target="_blank" rel="noopener noreferrer">
                Ask about freight or a local dealer
              </a>
              .
            </p>
          )}

          {/* Checkout button */}
          <a
            href={checkoutDisabled ? undefined : cart.checkoutUrl}
            role="link"
            aria-disabled={checkoutDisabled || undefined}
            aria-busy={checkingOut || undefined}
            tabIndex={checkoutDisabled ? -1 : undefined}
            onClick={handleCartCheckout}
            className="mt-6 block w-full rounded-md bg-brand-green-dark px-6 py-3 text-center text-sm font-semibold text-white transition-colors hover:bg-green-800 aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
          >
            <span aria-live="polite">
              {checkingOut ? 'Opening checkout…' : 'Proceed to Checkout'}
            </span>
          </a>

          {/* Continue shopping */}
          <a
            href="/products/"
            className="mt-3 block text-center text-sm text-brand-green-light hover:underline"
          >
            Continue Shopping
          </a>
        </div>
      </div>
      <MobileCheckoutBar
        cart={cart}
        disabled={checkoutDisabled}
        checkingOut={checkingOut}
        estimate={shippingEstimate}
        estimateLoading={estimateLoading}
        estimateUnavailable={estimateUnavailable}
        onEstimateShipping={
          hasShippableItems
            ? () => {
                zipInputRef.current?.scrollIntoView({ block: 'center' })
                zipInputRef.current?.focus({ preventScroll: true })
              }
            : undefined
        }
        onCheckout={handleCartCheckout}
      />
    </div>
  )
}
