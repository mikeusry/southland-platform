import type { ComponentType } from 'react'
import type { ProductVariant } from '@southland/shopify-storefront'

interface SizeGuideModule {
  productHandle: string
  default: ComponentType<{
    variants: ProductVariant[]
    onChoose: (id: string, quantity: number) => void
  }>
}

const guides = import.meta.glob<SizeGuideModule>('./*SizeGuide.tsx', { eager: true })

export function getProductSizeGuide(handle: string) {
  return Object.values(guides).find((guide) => guide.productHandle === handle)?.default
}
