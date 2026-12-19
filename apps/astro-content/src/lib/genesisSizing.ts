import { getProduct } from './appRateRules'
import { calculateApplication } from './appRateUtils'
import { selectLawnPacks } from './lawnPackSizing'
import type { LawnSizeVariant } from './lawnPackSizing'

export type LawnCondition = 'residential' | 'new-construction'
export type { LawnSizeVariant } from './lawnPackSizing'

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

export function genesisPackSelection(
  totalNeeded: number,
  variants: LawnSizeVariant[],
  ownsSprayer: boolean
) {
  return selectLawnPacks(genesis, totalNeeded, variants, ownsSprayer)
}
