/**
 * Storefront API response types for Southland Platform.
 *
 * These types represent the shapes returned by our GraphQL queries/mutations.
 * They are intentionally minimal — only the fields we actually query.
 */

// ─── Shop policies ───────────────────────────────────────────────────────────

export type ShopPolicyField = 'privacyPolicy' | 'termsOfService' | 'shippingPolicy' | 'refundPolicy'

export interface ShopPolicy {
  id: string
  title: string
  /** HTML body from Shopify Admin — do not modify or invent */
  body: string
  handle: string
  url: string
}

// ─── Money ───────────────────────────────────────────────────────────────────

export interface Money {
  amount: string
  currencyCode: string
}

// ─── Products ────────────────────────────────────────────────────────────────

export interface ProductImage {
  url: string
  altText: string | null
  width: number
  height: number
}

export interface VariantOption {
  name: string
  value: string
}

export interface SellingPlanAllocation {
  sellingPlan: {
    id: string
    name: string
  }
}

export interface ProductVariant {
  id: string
  title: string
  price: Money
  compareAtPrice: Money | null
  availableForSale: boolean
  sku: string | null
  /** UPC/EAN as entered in Shopify admin */
  barcode: string | null
  image: ProductImage | null
  selectedOptions: VariantOption[]
  /** Present when the variant is sold via a subscription / selling plan */
  sellingPlanAllocations: SellingPlanAllocation[]
}

export interface Product {
  id: string
  title: string
  handle: string
  description: string
  tags: string[]
  /** Handles of collections this product belongs to (for in-page filtering) */
  collectionHandles: string[]
  priceRange: {
    minVariantPrice: Money
  }
  images: ProductImage[]
  variants: ProductVariant[]
}

/**
 * Extended product type for Product Detail Pages.
 * Includes HTML description, all images, SEO metadata, and compareAtPrice.
 */
export interface ProductDetail extends Product {
  descriptionHtml: string
  vendor: string
  productType: string
  seo: {
    title: string | null
    description: string | null
  }
}

export interface Collection {
  title: string
  handle: string
  description: string
  products: Product[]
}

export interface CollectionSummary {
  id: string
  title: string
  handle: string
  description: string
  image: ProductImage | null
}

// ─── Cart ────────────────────────────────────────────────────────────────────

export interface CartLineAttribute {
  key: string
  value: string
}

export interface CartLineMerchandise {
  id: string
  title: string
  price: Money
  sku?: string | null
  weight?: number | null
  weightUnit?: string | null
  requiresShipping?: boolean
  product: {
    title: string
    handle: string
    images: ProductImage[]
  }
}

export interface CartLine {
  id: string
  quantity: number
  attributes: CartLineAttribute[]
  merchandise: CartLineMerchandise
  cost: {
    totalAmount: Money
  }
}

export interface CartDiscountAllocation {
  discountedAmount: Money
}

export interface Cart {
  id: string
  checkoutUrl: string
  totalQuantity: number
  cost: {
    totalAmount: Money
    subtotalAmount: Money
  }
  lines: CartLine[]
  /**
   * CART-level attributes (Shopify note_attributes). Distinct from the per-line
   * `attributes` on CartLine: these persist onto the order and are the only
   * channel the Shopify Web Pixel can read cross-origin (the pixel sandbox runs
   * on the checkout origin, where storefront sessionStorage is unreachable).
   */
  attributes: CartLineAttribute[]
  discountCodes: { code: string; applicable: boolean }[]
  discountAllocations: CartDiscountAllocation[]
}

// ─── Inputs ──────────────────────────────────────────────────────────────────

export interface CartLineInput {
  merchandiseId: string
  quantity: number
  sellingPlanId?: string
  attributes?: CartLineAttribute[]
}

export interface CartLineUpdateInput {
  id: string
  merchandiseId?: string
  quantity?: number
  attributes?: CartLineAttribute[]
}
