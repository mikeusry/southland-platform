/**
 * AddToCartButton — React island for PDP variant selection + add-to-cart.
 *
 * Renders variant selector (if multiple variants), quantity picker,
 * and add-to-cart button. Manages its own loading/success states.
 */

import { useState, useCallback, useEffect } from 'react'
import type { Cart, ProductVariant, Money } from '@southland/shopify-storefront'
import { addToCart, goToCheckoutAfterStamp } from '../../lib/cart'
import { trackAddToCart, trackBeginCheckout } from '../../lib/ecommerce-events'
import { addedToCartLabel, handleCheckoutLinkClick } from '../../lib/checkout-link'
import { gallonsFromVariant, pricePerGallon } from '../../lib/gallonsFromPackTitle'
import { getProductSizeGuide } from './productSizeGuides'
import TalkToRep from './TalkToRep'
import ZeroPointShipping from './ZeroPointShipping'
import { d2QuartPrice, portVaultPlan } from '../../lib/portD2Buying'

interface Props {
  variants: ProductVariant[]
  /** Product-level data for GA4 event tracking */
  productHandle: string
  productTitle: string
  productVendor?: string
  productType?: string
  /** Clarifies what the size chips mean (concentrate vs RTU, dose, etc.) */
  sizeNote?: string
  /** Numeric Shopify variant id from ?variant= so Shopping case clicks land on the case. */
  initialVariantId?: string | null
  /** Show pack gallons and $/gal on gallon and case sizes. Skip quarts. */
  showPerGallon?: boolean
  /**
   * After a successful add, keep a "<product> added to cart" panel with a Checkout
   * button and a Keep shopping link, instead of the 3-second "Added to cart!" label.
   * Piloted on Torched (SEO OS Task 05, 2026-12-10): on phones the label was the only
   * sign the add worked, and nothing pointed to checkout.
   */
  confirmOnAdd?: boolean
  showOptionPrices?: boolean
  commercialQuoteKind?: 'bob' | 'litter-life' | 'catalyst' | 'port' | 'd2' | 'zeropoint'
}

export function matchVariantId(variants: ProductVariant[], requested?: string | null): string {
  const fallback = variants.find((v) => v.availableForSale)?.id ?? variants[0]?.id ?? ''
  if (!requested) return fallback
  const needle = String(requested).replace(/^gid:\/\/shopify\/ProductVariant\//, '')
  const match = variants.find((v) => {
    const id = v.id.replace(/^gid:\/\/shopify\/ProductVariant\//, '')
    return v.id === requested || id === needle
  })
  return match?.id ?? fallback
}

/**
 * Selling plans owned by the southland-nexus Shopify app, the only app that bills renewals.
 * A plan owned by any other app sells a subscription that is charged once and never renews
 * (15 PORT buyers, Apr–Oct 2026, on the Headless app's "Monthly" plan 9984377077).
 */
const NEXUS_SELLING_PLAN_IDS = new Set(['gid://shopify/SellingPlan/10006266101'])

export function nexusSellingPlanId(variant: ProductVariant): string | null {
  const plan = variant.sellingPlanAllocations?.find((a) =>
    NEXUS_SELLING_PLAN_IDS.has(a.sellingPlan.id)
  )
  return plan?.sellingPlan.id ?? null
}

function formatPrice(money: Money): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: money.currencyCode || 'USD',
  }).format(Number(money.amount))
}

function packMath(variant: ProductVariant): { gallons: number; perGallon: string } | null {
  const gallons = gallonsFromVariant(variant)
  if (!gallons) return null
  const per = pricePerGallon(variant.price.amount, gallons)
  if (per == null) return null
  return {
    gallons,
    perGallon: formatPrice({ amount: String(per), currencyCode: variant.price.currencyCode }),
  }
}

export default function AddToCartButton({
  variants,
  productHandle,
  productTitle,
  productVendor,
  productType,
  sizeNote,
  initialVariantId,
  showPerGallon = false,
  confirmOnAdd = false,
  showOptionPrices = false,
  commercialQuoteKind,
}: Props) {
  const [selectedVariantId, setSelectedVariantId] = useState(() =>
    matchVariantId(variants, initialVariantId)
  )
  const [quantity, setQuantity] = useState(1)
  const [shippingZip, setShippingZip] = useState('')
  const [affectedDrains, setAffectedDrains] = useState('')
  const [vaults, setVaults] = useState('')
  const vaultPlan = portVaultPlan(vaults, variants)
  const drainCount = Number(affectedDrains)
  const drainBottles =
    Number.isSafeInteger(drainCount) && drainCount > 0 && drainCount <= 100
      ? Math.ceil(drainCount / 8)
      : null
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmedCart, setConfirmedCart] = useState<Cart | null>(null)
  const [confirmedLabel, setConfirmedLabel] = useState('')

  const SizeGuide = getProductSizeGuide(productHandle)
  const selectedVariant = variants.find((v) => v.id === selectedVariantId)
  const isAvailable = selectedVariant?.availableForSale ?? false
  const selectedPack = selectedVariant && showPerGallon ? packMath(selectedVariant) : null
  const d2UnitPrice = selectedVariant && d2QuartPrice(selectedVariant)

  useEffect(() => {
    if (!selectedVariant?.image?.url) return
    window.dispatchEvent(
      new CustomEvent('pdp-variant-image', { detail: { url: selectedVariant.image.url } })
    )
  }, [selectedVariant?.image?.url])

  useEffect(() => {
    if (!selectedVariant) return
    window.dispatchEvent(
      new CustomEvent('pdp-variant-price', {
        detail: { formatted: formatPrice(selectedVariant.price), title: selectedVariant.title },
      })
    )
  }, [selectedVariant])

  // Group variant options by name for selector UI
  const optionNames = Array.from(
    new Set(variants.flatMap((v) => v.selectedOptions.map((o) => o.name)))
  )
  const hasMultipleVariants = variants.length > 1

  // Notify ImageGallery when variant changes
  const handleVariantChange = useCallback(
    (variantId: string) => {
      setSelectedVariantId(variantId)
      setAdded(false)
      setConfirmedCart(null)
      const variant = variants.find((v) => v.id === variantId)
      if (variant?.image?.url) {
        window.dispatchEvent(
          new CustomEvent('pdp-variant-image', { detail: { url: variant.image.url } })
        )
      }
    },
    [variants]
  )

  function handleGuideChoice(id: string, packQuantity: number) {
    handleVariantChange(id)
    setQuantity(packQuantity)
    document
      .getElementById('pdp-size-options')
      ?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }

  const handleAddToCart = useCallback(async () => {
    if (!selectedVariant || !isAvailable) return
    setAdding(true)
    setError(null)
    // Hide the last confirmation so Checkout can't send a cart snapshot older than this add.
    setConfirmedCart(null)

    try {
      const sellingPlanId = nexusSellingPlanId(selectedVariant)
      if (selectedVariant.sellingPlanAllocations?.length && !sellingPlanId) {
        console.error(
          '[subscription] no Nexus selling plan offered',
          selectedVariant.id,
          selectedVariant.sellingPlanAllocations.map((a) => a.sellingPlan.id)
        )
        throw new Error('this subscription is temporarily unavailable')
      }
      const cart = await addToCart([
        {
          merchandiseId: selectedVariant.id,
          quantity,
          ...(sellingPlanId ? { sellingPlanId } : {}),
          attributes: [{ key: 'Source', value: 'Product Page' }],
        },
      ])
      // Cart mutation succeeded — confirm UX BEFORE tracking so a pixel
      // throw can never surface as "Failed to add to cart".
      if (confirmOnAdd) {
        setConfirmedLabel(
          addedToCartLabel(productTitle, selectedVariant.title, quantity, hasMultipleVariants)
        )
        setConfirmedCart(cart)
      } else {
        setAdded(true)
        setTimeout(() => setAdded(false), 3000)
      }

      // Best-effort pixel emission. Never let a tracking bug break the cart.
      try {
        trackAddToCart(
          {
            id: productHandle,
            handle: productHandle,
            title: productTitle,
            vendor: productVendor,
            productType: productType,
            variants,
          },
          selectedVariant,
          quantity
        )
      } catch (trackErr) {
        console.error('[pixel] trackAddToCart threw:', trackErr)
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.error('Add to cart failed:', msg, err)
      setError(`Failed to add to cart: ${msg}. Please try again.`)
    } finally {
      setAdding(false)
    }
  }, [selectedVariant, isAvailable, quantity, confirmOnAdd, productTitle, hasMultipleVariants])

  if (!selectedVariant) return null

  return (
    <div className={commercialQuoteKind ? 'space-y-2 sm:space-y-4' : 'space-y-4'}>
      {SizeGuide && <SizeGuide variants={variants} onChoose={handleGuideChoice} />}
      {sizeNote && !hasMultipleVariants && <p className="text-xs text-gray-600">{sizeNote}</p>}
      {/* Variant selector */}
      {hasMultipleVariants && (
        <div id="pdp-size-options" className="space-y-3">
          {optionNames.length === 1 ? (
            // Single option dimension — render as buttons
            <div>
              <label className="block text-sm font-medium text-gray-700">{optionNames[0]}</label>
              {sizeNote && <p className="mt-1 text-xs text-gray-600">{sizeNote}</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                {variants.map((variant) => {
                  const optionValue = variant.selectedOptions.find(
                    (o) => o.name === optionNames[0]
                  )?.value
                  const isSelected = variant.id === selectedVariantId
                  const isDisabled = !variant.availableForSale
                  const chipPack = showPerGallon && !isDisabled ? packMath(variant) : null

                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => handleVariantChange(variant.id)}
                      disabled={isDisabled}
                      aria-pressed={isSelected}
                      className={`rounded-md border ${commercialQuoteKind ? 'px-2 py-1.5 sm:px-4 sm:py-2' : 'px-4 py-2'} text-sm font-medium transition-colors ${
                        isSelected
                          ? 'border-brand-green-dark bg-brand-green-dark text-white'
                          : isDisabled
                            ? 'cursor-not-allowed border-gray-200 bg-gray-50 text-gray-400 line-through'
                            : 'border-gray-300 bg-white text-gray-700 hover:border-brand-green-light'
                      }`}
                    >
                      <span className="block">{optionValue ?? variant.title}</span>
                      {showOptionPrices && (
                        <span className="block text-xs font-normal">
                          {formatPrice(variant.price)}
                        </span>
                      )}
                      {chipPack && (
                        <span
                          className={`mt-0.5 block text-xs font-normal ${
                            isSelected ? 'text-white/80' : 'text-gray-500'
                          }`}
                        >
                          {chipPack.perGallon}/gal
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          ) : (
            // Multiple option dimensions — render as dropdown
            <div>
              <label htmlFor="variant-select" className="block text-sm font-medium text-gray-700">
                Option
              </label>
              {sizeNote && <p className="mt-1 text-xs text-gray-600">{sizeNote}</p>}
              <select
                id="variant-select"
                value={selectedVariantId}
                onChange={(e) => handleVariantChange(e.target.value)}
                className="mt-1 block w-full rounded-md border-gray-300 py-2 pl-3 pr-10 text-sm focus:border-brand-green-light focus:ring-brand-green-light"
              >
                {variants.map((variant) => (
                  <option key={variant.id} value={variant.id} disabled={!variant.availableForSale}>
                    {variant.title}
                    {!variant.availableForSale ? ' — Sold Out' : ''}
                    {' — '}
                    {formatPrice(variant.price)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Price display */}
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-2xl font-bold text-gray-900">
          {formatPrice(selectedVariant.price)}
        </span>
        {selectedVariant.compareAtPrice &&
          Number(selectedVariant.compareAtPrice.amount) > Number(selectedVariant.price.amount) && (
            <span className="text-base text-gray-500 line-through">
              {formatPrice(selectedVariant.compareAtPrice)}
            </span>
          )}
        {commercialQuoteKind === 'd2' && d2UnitPrice && (
          <span className="text-sm text-gray-600">
            {formatPrice(d2UnitPrice)}/qt equivalent · merchandise only
          </span>
        )}
        {selectedPack && (
          <span className="text-sm font-medium text-gray-600">
            {selectedPack.gallons === 1
              ? `${selectedPack.perGallon}/gal`
              : `${selectedPack.gallons} gal · ${selectedPack.perGallon}/gal`}
          </span>
        )}
      </div>

      {productHandle === 'pure-b-s-bio-surfactant' && selectedVariant.sku === 'PUREBS-Q' && (
        <div className="space-y-1 rounded-md border border-gray-200 p-3 text-sm">
          <label htmlFor="pure-bs-affected-drains" className="font-medium">
            How many affected household drains?
          </label>
          <p className="text-xs text-gray-600">
            For heavy drain buildup, the quart label calls for 1 oz per drain at night, once a week
            for four weeks. One quart covers up to eight drains. Leave undisturbed overnight, then
            rinse with hot water; repeat monthly for maintenance.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="pure-bs-affected-drains"
              type="number"
              inputMode="numeric"
              min="1"
              max="100"
              step="1"
              value={affectedDrains}
              onChange={(event) => setAffectedDrains(event.target.value)}
              className="w-20 rounded-md border border-gray-300 px-2 py-1"
            />
            {drainBottles !== null && (
              <button
                type="button"
                disabled={adding || !isAvailable}
                onClick={() => setQuantity(drainBottles)}
                className="font-semibold text-brand-green-dark underline disabled:opacity-50"
              >
                Choose {drainBottles} {drainBottles === 1 ? 'bottle' : 'bottles'}
              </button>
            )}
          </div>
          {affectedDrains !== '' && drainBottles === null && (
            <p className="text-xs text-gray-600">
              Enter 1–100 household drains. For facility-scale use, ask us about your application.
            </p>
          )}
        </div>
      )}
      {/* Quantity + Add to cart row */}
      <div className="flex items-center gap-3">
        <div className="flex items-center rounded-md border border-gray-300">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            className="px-3 py-2 text-gray-600 transition-colors hover:bg-gray-50"
            aria-label="Decrease quantity"
          >
            -
          </button>
          <span className="min-w-[3rem] py-2 text-center text-sm font-medium">{quantity}</span>
          <button
            type="button"
            onClick={() => setQuantity((q) => q + 1)}
            className="px-3 py-2 text-gray-600 transition-colors hover:bg-gray-50"
            aria-label="Increase quantity"
          >
            +
          </button>
        </div>

        <button
          type="button"
          onClick={handleAddToCart}
          disabled={adding || !isAvailable}
          className={`flex-1 rounded-md px-6 py-3 text-sm font-semibold text-white transition-colors ${
            added
              ? 'bg-green-600'
              : !isAvailable
                ? 'cursor-not-allowed bg-gray-400'
                : 'bg-brand-green-dark hover:bg-green-800'
          } disabled:opacity-60`}
        >
          {adding
            ? 'Adding...'
            : added
              ? 'Added to cart!'
              : !isAvailable
                ? 'Sold Out'
                : 'Add to Cart'}
        </button>
      </div>

      {commercialQuoteKind === 'port' && (
        <details className="rounded-md border border-gray-200 p-3 text-sm">
          <summary className="cursor-pointer font-semibold">Plan standard vault treatments</summary>
          <label className="mt-2 block">
            Number of 1,000-gallon vaults to treat
            <input
              value={vaults}
              onChange={(e) => setVaults(e.target.value)}
              type="number"
              min="1"
              max="100"
              step="1"
              className="ml-2 w-20 rounded border p-1"
            />
          </label>
          <p className="mt-2 text-xs">
            Label rate: 2.5 gallons of PORT and 15 gallons of water per 1,000-gallon vault, as
            needed. Consult us for other volumes.
          </p>
          {vaultPlan && (
            <p className="mt-2">
              {vaultPlan.productGallons} gallons of PORT and {vaultPlan.waterGallons} gallons of
              water.
            </p>
          )}
          {vaultPlan?.choices.map(({ variant, count, subtotal }) => (
            <button
              key={variant.id}
              type="button"
              className="mt-2 block rounded border px-2 py-1"
              onClick={() => handleGuideChoice(variant.id, count)}
            >
              Choose {count} × {variant.title} —{' '}
              {formatPrice({
                ...variant.price,
                amount: subtotal.amount,
              })}{' '}
              merchandise
            </button>
          ))}
          {vaultPlan && vaultPlan.vaultCount % 2 !== 0 && vaultPlan.vaultCount > 1 && (
            <p className="mt-2 text-xs">
              For a mixed case and jug or delivered bulk pricing, request a commercial quote.
            </p>
          )}
        </details>
      )}
      {commercialQuoteKind === 'zeropoint' && isAvailable && (
        <ZeroPointShipping
          variant={selectedVariant}
          quantity={quantity}
          zip={shippingZip}
          onZipChange={setShippingZip}
        />
      )}
      {commercialQuoteKind === 'zeropoint' && quantity > 1 && (
        <p className="text-sm font-semibold">
          Item total:{' '}
          {formatPrice({
            amount: String(Number(selectedVariant.price.amount) * quantity),
            currencyCode: selectedVariant.price.currencyCode,
          })}
        </p>
      )}
      {commercialQuoteKind && (
        <div className="space-y-2">
          {commercialQuoteKind !== 'zeropoint' && (
            <a
              href={
                commercialQuoteKind === 'port'
                  ? '#port-application'
                  : commercialQuoteKind === 'd2'
                    ? '#d2-application'
                    : '#calculator'
              }
              className="flex w-full justify-center rounded-md border border-brand-green-dark px-3 py-2 text-sm font-semibold text-brand-green-dark"
            >
              {commercialQuoteKind === 'bob'
                ? 'Calculate my flock requirement'
                : commercialQuoteKind === 'litter-life'
                  ? 'Calculate house requirements'
                  : commercialQuoteKind === 'port'
                    ? 'Vault treatment guidance'
                    : commercialQuoteKind === 'd2'
                      ? 'Label and use instructions'
                      : 'Plan water treatment'}
            </a>
          )}
          <TalkToRep
            productName={
              commercialQuoteKind === 'bob'
                ? 'Big Ole Bird'
                : commercialQuoteKind === 'litter-life'
                  ? 'Litter Life'
                  : commercialQuoteKind === 'port'
                    ? 'PORT'
                    : commercialQuoteKind === 'd2'
                      ? 'Alpet D2'
                      : commercialQuoteKind === 'zeropoint'
                        ? 'ZeroPoint'
                        : 'Catalyst'
            }
            productHandle={productHandle}
            isCommercial
            buttonLabel={
              ['port', 'd2', 'zeropoint'].includes(commercialQuoteKind)
                ? 'Get a delivered commercial quote'
                : commercialQuoteKind === 'catalyst'
                  ? 'Get a commercial quote'
                  : 'Get a house quote'
            }
            houseQuote={{
              kind: commercialQuoteKind,
              variantId: selectedVariant.id,
              sku: selectedVariant.sku,
              pack: selectedVariant.title,
              quantity,
              price: formatPrice(selectedVariant.price),
              deliveryZip: commercialQuoteKind === 'zeropoint' ? shippingZip : undefined,
            }}
          />
        </div>
      )}

      {/* Post-add confirmation (pilot) */}
      {confirmOnAdd && confirmedCart && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-md border border-green-200 bg-green-50 p-4"
          data-testid="atc-confirmation"
        >
          <p className="text-sm font-medium text-gray-900">
            <span aria-hidden="true" className="mr-1 text-green-700">
              ✓
            </span>
            {confirmedLabel} added to cart
          </p>
          <a
            href={confirmedCart.checkoutUrl}
            onClick={(event) =>
              handleCheckoutLinkClick(event, confirmedCart, {
                track: trackBeginCheckout,
                goToCheckout: goToCheckoutAfterStamp,
                navigate: (url) => window.location.assign(url),
              })
            }
            className="mt-3 block w-full rounded-md bg-brand-green-dark px-6 py-3 text-center text-sm font-semibold text-white transition-colors hover:bg-green-800"
          >
            Checkout
          </a>
          <button
            type="button"
            onClick={() => setConfirmedCart(null)}
            className="mt-2 block w-full text-center text-sm text-brand-green-light hover:underline"
          >
            Keep shopping
          </button>
        </div>
      )}

      {/* Error */}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
}
