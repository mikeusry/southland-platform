import { useRef, useState } from 'react'
import type { ProductVariant } from '@southland/shopify-storefront'
import { catalystWaterPlan, litterLifePlan } from '../../lib/commercialPoultryPlan'
import TalkToRep from '../product/TalkToRep'

const inputClass = 'mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm'
const money = (amount: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
const amount = (value: number) =>
  value > 0 && value < 0.001
    ? '< 0.001'
    : new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 }).format(value)

export default function CommercialPoultryPlanner({
  kind,
  variants = [],
}: {
  kind: 'litter-life' | 'catalyst'
  variants?: ProductVariant[]
}) {
  const [houses, setHouses] = useState(1)
  const [areaPerHouse, setAreaPerHouse] = useState(20000)
  const [onHand, setOnHand] = useState(0)
  const [water, setWater] = useState(0)
  const [method, setMethod] = useState<'medicator' | 'direct'>('medicator')
  const [bagQuantity, setBagQuantity] = useState(0)
  const [cartStatus, setCartStatus] = useState<'idle' | 'adding' | 'added' | 'error'>('idle')
  const [cartError, setCartError] = useState('')
  const [quoteSending, setQuoteSending] = useState(false)
  const ll = kind === 'litter-life'
  const plan = ll ? litterLifePlan(houses, areaPerHouse, onHand, variants) : null
  const dose = ll ? null : catalystWaterPlan(water, method)
  const bag = variants.find((variant) => variant.sku?.toUpperCase() === 'CAT-800G-BAG')
  const requestedBagQuantity = Number.isInteger(bagQuantity) && bagQuantity > 0 ? bagQuantity : 0
  const cartInFlight = useRef(false)
  const resetCartStatus = () => {
    if (!cartInFlight.current) setCartStatus('idle')
  }
  const quoteLines =
    plan?.lines.map(({ variant, quantity, price }) => ({
      variantId: variant.id,
      sku: variant.sku,
      pack: variant.title,
      quantity,
      price: money(price),
    })) ?? []
  const firstLine = quoteLines[0]
  const canAdd = Boolean(plan && plan.lines.length && !plan.quoteOnly && plan.subtotal !== null)
  async function addPlan() {
    if (!canAdd || !plan || cartInFlight.current) return
    cartInFlight.current = true
    setCartStatus('adding')
    setCartError('')
    try {
      const { addToCart } = await import('../../lib/cart')
      await addToCart(
        plan.lines.map(({ variant, quantity }) => ({
          merchandiseId: variant.id,
          quantity,
          attributes: [{ key: 'Source', value: 'Litter Life House Calculator' }],
        }))
      )
      const { trackAddToCartClicked } = await import('../../lib/leadCapture')
      trackAddToCartClicked(
        'application_rate_calculator',
        'poultry-litter-amendment',
        plan.lines.reduce((sum, line) => sum + line.quantity, 0),
        plan.subtotal ?? undefined
      )
      setCartStatus('added')
    } catch {
      setCartStatus('error')
      setCartError('Could not add packs. Please try again or request a quote.')
    } finally {
      cartInFlight.current = false
    }
  }

  return (
    <section
      className="grid gap-4 rounded-xl border border-gray-200 bg-white p-4 sm:p-6 md:grid-cols-2"
      data-commercial-planner={kind}
    >
      <div className="space-y-3">
        {ll ? (
          <>
            <p className="text-sm font-semibold">One standard application</p>
            <p className="text-sm text-gray-700">
              Label: 1 gallon of concentrate plus 9 gallons of water per 2,000 sq ft. Apply 7–14
              days before placement for ammonia control.
            </p>
            <div className="flex flex-wrap gap-2">
              {[1, 2, 4, 6].map((count) => (
                <button
                  key={count}
                  type="button"
                  disabled={cartStatus === 'adding' || quoteSending}
                  onClick={() => {
                    setHouses(count)
                    resetCartStatus()
                  }}
                  className="rounded-md border px-3 py-2 text-sm"
                >
                  {count} {count === 1 ? 'house' : 'houses'}
                </button>
              ))}
            </div>
            <label className="block text-sm font-medium">
              Number of houses{' '}
              <input
                type="number"
                min={1}
                step={1}
                value={houses || ''}
                disabled={cartStatus === 'adding' || quoteSending}
                onChange={(e) => {
                  setHouses(Number(e.target.value))
                  resetCartStatus()
                }}
                className={inputClass}
              />
            </label>
            <label className="block text-sm font-medium">
              Square feet per house{' '}
              <input
                type="number"
                min={1}
                step="any"
                value={areaPerHouse || ''}
                disabled={cartStatus === 'adding' || quoteSending}
                onChange={(e) => {
                  setAreaPerHouse(Number(e.target.value))
                  resetCartStatus()
                }}
                className={inputClass}
              />
            </label>
            <p className="text-xs text-gray-600">
              20,000 sq ft is a starting example. Enter your actual floor area.
            </p>
            <label className="block text-sm font-medium">
              Concentrate gallons already on hand{' '}
              <input
                type="number"
                min={0}
                step="any"
                value={onHand}
                disabled={cartStatus === 'adding' || quoteSending}
                onChange={(e) => {
                  setOnHand(Number(e.target.value))
                  resetCartStatus()
                }}
                className={inputClass}
              />
            </label>
          </>
        ) : (
          <>
            <p className="text-sm font-semibold">Catalyst powder — label directions</p>
            <p className="text-sm text-gray-700">
              Medicator: 2 scoops per 5 gallons of stock solution, set at 1:128. Direct mixing: 1
              teaspoon per 5 gallons of fresh drinking water.
            </p>
            <label className="block text-sm font-medium">
              Application method{' '}
              <select
                value={method}
                disabled={quoteSending}
                onChange={(e) => setMethod(e.target.value as 'medicator' | 'direct')}
                className={inputClass}
              >
                <option value="medicator">Medicator (1:128)</option>
                <option value="direct">Direct mixing</option>
              </select>
            </label>
            <label className="block text-sm font-medium">
              Total gallons of drinking water to treat{' '}
              <input
                type="number"
                min={0}
                step="any"
                value={water || ''}
                disabled={quoteSending}
                onChange={(e) => setWater(Number(e.target.value))}
                className={inputClass}
              />
            </label>
            <p className="text-xs text-gray-600">
              Use measured water consumption for the chosen treatment period. No house-size or
              treatment-duration assumptions.
            </p>
          </>
        )}
      </div>
      <div className="space-y-3" aria-live="polite">
        {ll ? (
          plan ? (
            <>
              <p className="text-lg font-bold">{amount(plan.concentrate)} gallons concentrate</p>
              <p className="text-sm">
                {amount(plan.water)} gallons water for {amount(plan.area)} sq ft;{' '}
                {amount(plan.needed)} gallons concentrate to purchase after on-hand product.
              </p>
              {plan.needed === 0 ? (
                <p className="text-sm font-semibold">You have enough concentrate on hand.</p>
              ) : plan.lines.length ? (
                <>
                  <ul className="space-y-1">
                    {plan.lines.map(({ variant, quantity, price }) => (
                      <li key={variant.id} className="text-sm">
                        {quantity} × {variant.title} — {money(price * quantity)}
                      </li>
                    ))}
                  </ul>
                  <p className="font-semibold">Merchandise subtotal: {money(plan.subtotal ?? 0)}</p>
                  <p className="text-xs text-gray-600">
                    Shipping is calculated at checkout. For large shipments, request a delivered
                    quote; dealer availability varies.
                  </p>
                </>
              ) : (
                <p className="text-sm">
                  A complete available pack combination could not be calculated. Request a delivered
                  quote or visit the product page for current sizes.
                </p>
              )}
              {plan.needed > 0 && plan.quoteOnly && (
                <p className="rounded bg-amber-50 p-3 text-sm">
                  For this quantity, request a delivered quote before ordering. Large orders may
                  need freight pricing.
                </p>
              )}
              {plan.needed > 0 && variants.length > 0 && (
                <TalkToRep
                  key={`ll-${houses}-${areaPerHouse}-${onHand}-${quoteLines.map((line) => line.variantId + ':' + line.quantity).join(',')}`}
                  idPrefix="ll-plan-rep"
                  onSubmittingChange={setQuoteSending}
                  productName="Litter Life"
                  productHandle="poultry-litter-amendment"
                  isCommercial
                  buttonLabel="Request a delivered house quote"
                  houseQuote={{
                    kind: 'litter-life',
                    variantId: firstLine?.variantId ?? '',
                    sku: firstLine?.sku,
                    pack: firstLine?.pack ?? 'Pack selection needed',
                    quantity: firstLine?.quantity ?? 0,
                    price: firstLine?.price ?? 'To be quoted',
                    otherPacks: quoteLines.slice(1),
                    houses,
                    area: plan.area,
                    details: `Calculated standard concentrate: ${amount(plan.concentrate)} gal; on hand: ${amount(onHand)} gal; required purchase: ${amount(plan.needed)} gal; merchandise subtotal: ${plan.subtotal === null ? 'To be quoted' : money(plan.subtotal)}`,
                  }}
                />
              )}
              {canAdd && (
                <button
                  type="button"
                  disabled={cartStatus === 'adding' || quoteSending}
                  onClick={addPlan}
                  className="w-full rounded-md bg-brand-green-dark px-3 py-3 text-sm font-semibold text-white"
                >
                  {cartStatus === 'adding'
                    ? 'Adding…'
                    : cartStatus === 'added'
                      ? 'Added to cart!'
                      : 'Add selected packs to cart'}
                </button>
              )}
              {cartError && (
                <p role="alert" className="text-sm text-red-700">
                  {cartError}
                </p>
              )}
              {!variants.length && (
                <a
                  href="/products/poultry-litter-amendment/#calculator"
                  className="text-sm font-semibold underline"
                >
                  Check current packs and request a quote
                </a>
              )}
            </>
          ) : (
            <p className="text-sm">Enter a valid house count, area and quantity on hand.</p>
          )
        ) : (
          <>
            {dose &&
              (dose.method === 'direct' ? (
                <p className="text-lg font-bold">
                  {amount(dose.teaspoons)} teaspoons for direct mixing
                </p>
              ) : (
                <>
                  <p className="text-lg font-bold">
                    Nominal stock needed: {amount(dose.stockGallons)} gallons
                  </p>
                  <p className="text-sm">
                    Prepare {dose.batches} full label {dose.batches === 1 ? 'batch' : 'batches'}:{' '}
                    {amount(dose.preparedStock)} gallons of stock using {amount(dose.scoops)}{' '}
                    scoops. Use the required stock at the label's 1:128 setting and check the
                    medicator calibration.
                  </p>
                </>
              ))}
            <p className="rounded bg-amber-50 p-3 text-sm">
              A bag contains 800 g. Scoop weight has not been verified, so there is no calculated
              bag quantity. Choose bags based on your measured use or request technical sizing help.
            </p>
            {bag && (
              <label className="block text-sm font-medium">
                Requested 800 g bags (optional, chosen by you){' '}
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={bagQuantity || ''}
                  disabled={quoteSending}
                  onChange={(e) => setBagQuantity(Number(e.target.value))}
                  className={inputClass}
                />
                <span className="block text-xs text-gray-600">
                  {money(Number(bag.price.amount))} per bag;{' '}
                  {bag.availableForSale ? 'available' : 'availability needs confirmation'}
                </span>
              </label>
            )}
            {bag ? (
              <TalkToRep
                key={`cat-${water}-${method}-${bagQuantity}`}
                idPrefix="cat-plan-rep"
                onSubmittingChange={setQuoteSending}
                productName="Catalyst"
                productHandle="catalyst-poultry-vitamin"
                isCommercial
                buttonLabel="Request technical sizing or delivered quote"
                houseQuote={{
                  kind: 'catalyst',
                  variantId: bag.id,
                  sku: bag.sku,
                  pack: bag.title,
                  quantity: requestedBagQuantity,
                  price: money(Number(bag.price.amount)),
                  waterUse: water > 0 ? `${amount(water)} gallons total` : undefined,
                  details: `Application: ${method === 'medicator' ? 'Medicator 1:128' : 'Direct mixing'}; bag count is buyer-selected, not calculated; pack ${bag.availableForSale ? 'available for sale' : 'availability needs confirmation'}.`,
                }}
              />
            ) : (
              <a
                href="/products/catalyst-poultry-vitamin/#calculator"
                className="text-sm font-semibold underline"
              >
                View the current powder pack and request sizing help
              </a>
            )}
          </>
        )}
      </div>
    </section>
  )
}
