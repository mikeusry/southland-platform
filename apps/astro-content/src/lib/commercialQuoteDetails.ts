export type HouseQuote = {
  kind?: 'bob' | 'litter-life' | 'catalyst' | 'port' | 'd2' | 'zeropoint'
  variantId: string
  sku?: string | null
  pack: string
  quantity: number
  price: string
  deliveryZip?: string
  otherPacks?: {
    variantId: string
    sku?: string | null
    pack: string
    quantity: number
    price: string
  }[]
  details?: string
  houses?: number
  area?: number
  waterUse?: string
}

export function buildCommercialQuoteDetails(
  houseQuote: HouseQuote | undefined,
  fd: FormData
): string {
  const operationQuote =
    houseQuote?.kind === 'port' || houseQuote?.kind === 'd2' || houseQuote?.kind === 'zeropoint'
  const extendedQuote = houseQuote?.kind === 'litter-life' || houseQuote?.kind === 'catalyst'
  return houseQuote
    ? [
        operationQuote
          ? 'Commercial delivered quote requested: ' + houseQuote.kind
          : 'House quote requested.',
        'Selected pack: ' + houseQuote.pack,
        'SKU: ' + (houseQuote.sku || 'not available'),
        'Variant: ' + houseQuote.variantId,
        'Selected quantity: ' + houseQuote.quantity,
        'Displayed pack price: ' + houseQuote.price,
        ...(houseQuote.otherPacks ?? []).map(
          (pack) =>
            `Additional pack: ${pack.pack}; SKU: ${pack.sku || 'not available'}; Variant: ${pack.variantId}; Quantity: ${pack.quantity}; Displayed pack price: ${pack.price}`
        ),
        ...(houseQuote.details ? [houseQuote.details] : []),
        'Delivery ZIP: ' + fd.get('delivery_zip'),
        ...(operationQuote
          ? [
              'Operation details: ' + (fd.get('operation') || 'not specified'),
              'Intended application: ' + (fd.get('application') || 'not specified'),
              'Existing dealer/source: ' + (fd.get('dealer') || 'not specified'),
              'Recurring requirement: ' + (fd.get('recurring') || 'not specified'),
            ]
          : [
              'Number of houses: ' + (fd.get('houses') || 'not specified'),
              'Water use (if known): ' + (fd.get('water_use') || 'not specified'),
            ]),
        'Requested timing: ' + (fd.get('timing') || 'not specified'),
        ...(extendedQuote
          ? [
              'House floor area (sq ft): ' + (fd.get('house_area') || 'not specified'),
              'Medicator or application setup: ' + (fd.get('medicator') || 'not specified'),
              'Existing dealer/source: ' + (fd.get('dealer') || 'not specified'),
              'Recurring requirement: ' + (fd.get('recurring') || 'not specified'),
            ]
          : []),
      ].join('\n')
    : ''
}
