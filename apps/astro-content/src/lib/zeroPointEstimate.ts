import type { ProductVariant } from '@southland/shopify-storefront'

export function zeroPointEstimateInput(
  variant: Pick<ProductVariant, 'sku' | 'id' | 'price'>,
  quantity: number,
  destinationZip: string
) {
  const variantId = variant.id.match(/^gid:\/\/shopify\/ProductVariant\/(\d+)$/)?.[1]
  const sku = variant.sku?.trim()
  const price = Number(variant.price.amount)
  if (
    !variantId ||
    !sku ||
    !/^\d{5}$/.test(destinationZip) ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > 1000 ||
    !Number.isFinite(price) ||
    price <= 0 ||
    price * quantity > 1000000 ||
    variant.price.currencyCode !== 'USD'
  )
    return null
  // Nexus resolves the exact SKU and variant against its authoritative packing catalog.
  return {
    items: [{ sku, variantId, quantity, grams: 0 }],
    destinationZip,
    cartSubtotal: price * quantity,
  }
}
