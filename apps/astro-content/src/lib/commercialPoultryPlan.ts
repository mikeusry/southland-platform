import type { ProductVariant } from '@southland/shopify-storefront'
import { optimizeContainers } from './appRateUtils'
import type { ContainerSize } from './appRateTypes'

const LITTER_PACKS: Record<string, { gallons: number; weight: number; unitsPerCarton: number }> = {
  'LL-1G': { gallons: 1, weight: 10, unitsPerCarton: 4 },
  'LL-2.5G': { gallons: 2.5, weight: 24, unitsPerCarton: 2 },
  'LL-2X2.5G-CASE': { gallons: 5, weight: 48, unitsPerCarton: 1 },
  'LL-4X1G-CASE': { gallons: 4, weight: 40, unitsPerCarton: 1 },
}

export function litterLifePlan(
  houses: number,
  areaPerHouse: number,
  onHand: number,
  variants: ProductVariant[]
) {
  if (
    !Number.isInteger(houses) ||
    houses <= 0 ||
    !Number.isFinite(areaPerHouse) ||
    areaPerHouse <= 0 ||
    !Number.isFinite(onHand) ||
    onHand < 0
  )
    return null
  const area = houses * areaPerHouse
  if (!Number.isFinite(area)) return null
  const concentrate = area / 2000
  const water = concentrate * 9
  const needed = Math.max(0, concentrate - onHand)
  if (needed === 0)
    return { area, concentrate, water, needed, lines: [], subtotal: 0, weight: 0, quoteOnly: false }

  // The checkout catalog uses exact SKU-specific packed weights. Beyond the
  // existing finite package optimizer, a full commercial quote is safer.
  const packs = variants.flatMap((variant) => {
    const pack = LITTER_PACKS[(variant.sku ?? '').toUpperCase()]
    const price = Number(variant.price.amount)
    if (!pack || !variant.availableForSale || !Number.isFinite(price) || price <= 0) return []
    return [{ variant, pack, price }]
  })
  const containers: ContainerSize[] = packs.map(({ variant, pack, price }) => ({
    label: variant.title,
    amount: pack.gallons * 128,
    packageUnit: 'oz',
    price,
    priceAsOf: 'Storefront',
    variantGid: variant.id,
    availableForSale: true,
    preferSingleSku: false,
  }))
  const purchase =
    needed <= 60
      ? optimizeContainers(
          { containers, maxContainerCount: 12, showAlternatives: true },
          needed,
          'gal'
        )
      : null
  const lines = (purchase?.containers ?? []).flatMap((line) => {
    const selected = packs.find(({ variant }) => variant.id === line.variantGid)
    return selected ? [{ ...selected, quantity: line.quantity }] : []
  })
  const gallons = lines.reduce((sum, line) => sum + line.pack.gallons * line.quantity, 0)
  if (gallons < needed || lines.some((line) => line.quantity > 12)) {
    return {
      area,
      concentrate,
      water,
      needed,
      lines: [],
      subtotal: null,
      weight: null,
      quoteOnly: true,
    }
  }
  const weight = lines.reduce((sum, line) => sum + line.pack.weight * line.quantity, 0)
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0)
  const cartons = lines.reduce(
    (sum, line) => sum + Math.ceil(line.quantity / line.pack.unitsPerCarton),
    0
  )
  // Match the estimator's large-order guard for the known LL carton configurations.
  return {
    area,
    concentrate,
    water,
    needed,
    lines,
    subtotal,
    weight,
    quoteOnly: weight > 150 || cartons > 4,
  }
}

export function catalystWaterPlan(waterGallons: number, method: 'medicator' | 'direct') {
  if (!Number.isFinite(waterGallons) || waterGallons <= 0) return null
  if (method === 'direct') {
    return { method, teaspoons: waterGallons / 5 } as const
  }
  // Label: 2 scoops per 5 gallons of stock, medicator set at 1:128.
  // Full stock buckets avoid estimating partial scoops. Never convert scoops to bags.
  const stockGallons = waterGallons / 128
  const batches = Math.ceil(stockGallons / 5)
  return { method, stockGallons, batches, preparedStock: batches * 5, scoops: batches * 2 } as const
}
