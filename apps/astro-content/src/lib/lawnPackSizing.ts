import type { ProductVariant } from '@southland/shopify-storefront'
import { optimizeContainers } from './appRateUtils'
import type { ContainerRecommendation, ContainerSize, ProductConfig } from './appRateTypes'

export type LawnSizeVariant = Pick<ProductVariant, 'id' | 'title' | 'price' | 'availableForSale'>

function livePack(pack: ContainerSize, variants: LawnSizeVariant[]): ContainerSize {
  const variant = variants.find((v) => v.id === pack.variantGid)
  const price = Number(variant?.price.amount)
  return {
    ...pack,
    price: Number.isFinite(price) && price >= 0 ? price : pack.price,
    availableForSale: !!variant?.availableForSale && Number.isFinite(price) && price >= 0,
  }
}

export function selectLawnPacks(
  product: Pick<ProductConfig, 'containers' | 'maxContainerCount'>,
  totalNeeded: number,
  variants: LawnSizeVariant[],
  ownsSprayer: boolean
) {
  if (!Number.isFinite(totalNeeded) || totalNeeded <= 0) return null
  const sprayer = variants.find((v) => v.title === 'Sprayer Quart' && v.availableForSale)
  const sprayerPrice = Number(sprayer?.price.amount)
  if (!ownsSprayer && (!sprayer || !Number.isFinite(sprayerPrice) || sprayerPrice < 0)) return null

  const containers = product.containers.map((pack) => livePack(pack, variants))
  const liveProduct = { ...product, containers, showAlternatives: false }
  const starter: ContainerRecommendation[] = []
  if (!ownsSprayer && sprayer) {
    starter.push({
      label: sprayer.title,
      quantity: 1,
      priceEach: sprayerPrice,
      subtotal: sprayerPrice,
      variantGid: sprayer.id,
      availableForSale: true,
    })
  }

  const remaining = Math.max(0, totalNeeded - (starter.length ? 32 : 0))
  const refill = remaining > 0 ? optimizeContainers(liveProduct, remaining, 'oz') : null
  if (remaining > 0 && (!refill || refill.excessAmount < 0)) return null

  const packs = [...starter, ...(refill?.containers ?? [])]
  const excess = refill ? refill.excessAmount : Math.max(0, 32 - totalNeeded)
  return {
    packs,
    cost: packs.reduce((sum, pack) => sum + pack.subtotal, 0),
    excess,
  }
}
