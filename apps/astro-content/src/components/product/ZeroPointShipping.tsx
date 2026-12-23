import { useState } from 'react'
import type { ProductVariant } from '@southland/shopify-storefront'
import { zeroPointEstimateInput } from '../../lib/zeroPointEstimate'

export default function ZeroPointShipping({
  variant,
  quantity,
  zip,
  onZipChange,
}: {
  variant: ProductVariant
  quantity: number
  zip: string
  onZipChange: (zip: string) => void
}) {
  const [result, setResult] = useState<{ key: string; text: string } | null>(null)
  const [pending, setPending] = useState(false)
  const request = zeroPointEstimateInput(variant, quantity, zip)
  const key = request ? JSON.stringify(request) : ''
  async function estimate() {
    if (!key || pending) return
    setPending(true)
    setResult(null)
    try {
      const response = await fetch(
        'https://nexus.southlandorganics.com/api/public/shipping-estimate',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: key,
          signal: AbortSignal.timeout(10000),
        }
      )
      if (!response.ok) throw new Error('Estimate unavailable')
      const data = await response.json()
      const rate = data.estimate?.lowestRate
      const text =
        data.analysis?.recommendation === 'ltl_suggest'
          ? 'Request a delivered commercial quote for freight.'
          : typeof rate === 'number' && Number.isFinite(rate) && rate >= 0
            ? `Estimated shipping $${rate.toFixed(2)} · final rate at checkout`
            : 'Shipping estimate unavailable. Confirm at checkout or request a quote.'
      setResult({ key, text })
    } catch {
      setResult({
        key,
        text: 'Shipping estimate unavailable. Confirm at checkout or request a quote.',
      })
    } finally {
      setPending(false)
    }
  }
  return (
    <div className="space-y-1 rounded-md border border-gray-200 p-2 text-sm">
      <label htmlFor="zeropoint-shipping-zip" className="font-semibold">
        Estimate shipping
      </label>
      <div className="flex gap-2">
        <input
          id="zeropoint-shipping-zip"
          value={zip}
          onChange={(event) => onZipChange(event.target.value)}
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={5}
          placeholder="ZIP code"
          className="min-w-0 flex-1 rounded border border-gray-300 px-2 py-1"
        />
        <button
          type="button"
          disabled={!key || pending}
          onClick={estimate}
          className="rounded border border-brand-green-dark px-2 py-1 font-semibold disabled:opacity-50"
        >
          {pending ? 'Checking…' : 'Estimate'}
        </button>
      </div>
      {result?.key === key && <p role="status">{result.text}</p>}
    </div>
  )
}
