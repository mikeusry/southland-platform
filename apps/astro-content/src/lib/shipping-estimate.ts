import type { Cart } from '@southland/shopify-storefront'

const gramsPerUnit: Record<string, number> = {
  GRAMS: 1,
  KILOGRAMS: 1000,
  OUNCES: 28.349523125,
  POUNDS: 453.59237,
}

export function shippingEstimateRequest(cart: Cart, destinationZip: string) {
  const lines = cart.lines.filter((line) => line.merchandise.requiresShipping !== false)
  if (!lines.length || !/^\d{5}$/.test(destinationZip)) return null
  const items = lines.map((line) => {
    const { sku, id, weight, weightUnit } = line.merchandise
    const variantId = id.match(/^gid:\/\/shopify\/ProductVariant\/(\d+)$/)?.[1]
    if (!variantId) return null
    const grams =
      weight && weight > 0 && weightUnit && gramsPerUnit[weightUnit]
        ? Math.round(weight * gramsPerUnit[weightUnit])
        : 0
    return { sku: sku?.trim() || variantId, variantId, quantity: line.quantity, grams }
  })
  if (items.some((item) => item === null)) return null
  const cartSubtotal =
    lines.length === cart.lines.length
      ? Number(cart.cost.subtotalAmount.amount)
      : lines.reduce((sum, line) => sum + Number(line.cost.totalAmount.amount), 0)
  return { items, destinationZip, cartSubtotal }
}

// Nexus public rates are USD. Round each component to cents before adding.
export function estimatedCartTotal(
  subtotal: string,
  currency: string,
  shippingRate: number | undefined
): number | null {
  const amount = Number(subtotal)
  if (
    currency !== 'USD' ||
    !subtotal.trim() ||
    !Number.isFinite(amount) ||
    amount < 0 ||
    shippingRate === undefined ||
    !Number.isFinite(shippingRate) ||
    shippingRate < 0
  ) {
    return null
  }
  return (Math.round(amount * 100) + Math.round(shippingRate * 100)) / 100
}
