import type { Money, ProductVariant } from '@southland/shopify-storefront'

function validPrice(money: Money): boolean {
  return (
    money.amount.trim() !== '' && Number.isFinite(Number(money.amount)) && Number(money.amount) >= 0
  )
}

export function portVaultPlan(input: string, variants: ProductVariant[]) {
  const vaultCount = Number(input)
  if (!Number.isSafeInteger(vaultCount) || vaultCount < 1 || vaultCount > 100) return null
  const choices = [
    { sku: 'PORT-2.5G', count: vaultCount },
    ...(vaultCount % 2 === 0 ? [{ sku: 'PORT-2X2.5G-CASE', count: vaultCount / 2 }] : []),
  ].flatMap(({ sku, count }) => {
    const variant = variants.find(
      (v) => v.sku?.toUpperCase() === sku && v.availableForSale && validPrice(v.price)
    )
    return variant
      ? [
          {
            variant,
            count,
            subtotal: {
              ...variant.price,
              amount: ((Math.round(Number(variant.price.amount) * 100) * count) / 100).toFixed(2),
            },
          },
        ]
      : []
  })
  return { vaultCount, productGallons: vaultCount * 2.5, waterGallons: vaultCount * 15, choices }
}

const D2_QUARTS: Readonly<Record<string, number>> = {
  'BSI-D2-1Q-BOTTLE': 1,
  'BSI-D2-4X1Q-CASE': 4,
  'BSI-D2-12X1Q-CASE': 12,
  'BSI-D2-5G-PAIL-SPIGOT': 20,
}

export function d2QuartPrice(variant: ProductVariant): Money | null {
  const quarts = D2_QUARTS[variant.sku?.toUpperCase() ?? '']
  if (!quarts || !validPrice(variant.price)) return null
  return {
    ...variant.price,
    amount: (Math.round(Math.round(Number(variant.price.amount) * 100) / quarts) / 100).toFixed(2),
  }
}
