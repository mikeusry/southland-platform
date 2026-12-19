import type { ProductVariant } from '@southland/shopify-storefront'
import { getProduct } from './appRateRules'
import { calculateApplication, optimizeContainers } from './appRateUtils'
import type { ContainerRecommendation, ContainerSize, ProductConfig } from './appRateTypes'

export type LawnCondition = 'residential' | 'new-construction'
export type LawnSizeVariant = Pick<ProductVariant, 'id' | 'title' | 'price' | 'availableForSale'>

const genesis = getProduct('genesis')!

export function genesisAmounts(area: number, condition: LawnCondition) {
  const rule = genesis.rates.find((rate) => rate.useCase === condition)!
  const standard = genesis.rates.find((rate) => rate.useCase === 'residential')!
  const application = calculateApplication(genesis, rule, area, 'sqft', 0)
  const maintenance = calculateApplication(genesis, standard, area, 'sqft', 0)
  if (!application || !maintenance || !Number.isFinite(application.totalNeeded)) return null

  const first = application.totalNeeded
  const later = maintenance.totalNeeded
  const firstTwo = condition === 'new-construction' ? 2 * first : first + later
  return {
    first,
    seasonMin: firstTwo + later,
    seasonMax: firstTwo + 2 * later,
    rangeMin: (area / 1000) * (rule.rateMin ?? rule.rate),
    rangeMax: (area / 1000) * (rule.rateMax ?? rule.rate),
    rateLabel: `${rule.rateMin}–${rule.rateMax} fl oz per 1,000 sq ft`,
  }
}

function livePack(pack: ContainerSize, variants: LawnSizeVariant[]): ContainerSize {
  const variant = variants.find((v) => v.id === pack.variantGid)
  const price = Number(variant?.price.amount)
  return {
    ...pack,
    price: Number.isFinite(price) && price >= 0 ? price : pack.price,
    availableForSale: !!variant?.availableForSale && Number.isFinite(price) && price >= 0,
  }
}

export function genesisPackSelection(
  totalNeeded: number,
  variants: LawnSizeVariant[],
  ownsSprayer: boolean
) {
  if (!Number.isFinite(totalNeeded) || totalNeeded <= 0) return null
  const sprayer = variants.find((v) => v.title === 'Sprayer Quart' && v.availableForSale)
  const sprayerPrice = Number(sprayer?.price.amount)
  if (!ownsSprayer && (!sprayer || !Number.isFinite(sprayerPrice) || sprayerPrice < 0)) return null

  const containers = genesis.containers.map((pack) => livePack(pack, variants))
  const liveProduct: ProductConfig = { ...genesis, containers, showAlternatives: false }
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
