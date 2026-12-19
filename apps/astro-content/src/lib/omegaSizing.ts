import { selectLawnPacks } from './lawnPackSizing'
import type { LawnSizeVariant } from './lawnPackSizing'
import type { ContainerSize } from './appRateTypes'

export type OmegaMode = 'tank' | 'lawn'

// The current package label specifies 8 fl oz per 1,000 sq ft at 1:20.
// The separately published lawn program gives a starting range of 6–8 fl oz.
// The published hydroseeding instructions specify 1 gal per 500 gal of slurry.
export function omegaAmounts(mode: OmegaMode, size: number) {
  if (!Number.isFinite(size) || size <= 0) return null
  if (mode === 'tank') return { first: (size / 500) * 128, season: null, rangeMin: null }
  const first = (size / 1000) * 8
  return { first, season: first * 4, rangeMin: (size / 1000) * 6 }
}

const containers: ContainerSize[] = [
  ['Quart', 32, 18, '42543718007029'],
  ['1 Gallon', 128, 51, '29491709706338'],
  ['2.5 Gallon', 320, 113, '29491709739106'],
  ['2x2.5 Gallon Case', 640, 218, '44406345662709'],
  ['4x1 Gallon Case', 512, 196, '44406346514677'],
].map(([label, amount, price, id]) => ({
  label: String(label),
  amount: Number(amount),
  packageUnit: 'oz',
  price: Number(price),
  priceAsOf: '2026-12-19',
  variantGid: `gid://shopify/ProductVariant/${id}`,
  availableForSale: true,
  preferSingleSku: false,
}))

export function omegaPackSelection(
  totalNeeded: number,
  variants: LawnSizeVariant[],
  ownsSprayer: boolean
) {
  return selectLawnPacks({ containers, maxContainerCount: 10 }, totalNeeded, variants, ownsSprayer)
}
