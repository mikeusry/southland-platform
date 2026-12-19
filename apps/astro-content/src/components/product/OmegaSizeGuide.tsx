import { useState } from 'react'
import { omegaAmounts, omegaPackSelection } from '../../lib/omegaSizing'
import type { OmegaMode } from '../../lib/omegaSizing'
import type { LawnSizeVariant } from '../../lib/lawnPackSizing'

interface Props {
  variants: LawnSizeVariant[]
  onChoose: (id: string, quantity: number) => void
}

const ounces = (value: number) => `${Number(value.toFixed(1))} fl oz`
const dollars = (value: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value)

export const productHandle = 'omega-soil-activator'

export default function OmegaSizeGuide({ variants, onChoose }: Props) {
  const [mode, setMode] = useState<OmegaMode>('tank')
  const [size, setSize] = useState('')
  const [ownsSprayer, setOwnsSprayer] = useState(true)
  const [plan, setPlan] = useState<'first' | 'season'>('first')
  const amounts = omegaAmounts(mode, Number(size))
  const selection =
    amounts &&
    omegaPackSelection(
      plan === 'season' && amounts.season !== null ? amounts.season : amounts.first,
      variants,
      mode === 'tank' || ownsSprayer
    )
  const presets =
    mode === 'tank'
      ? [
          [500, '500 gal'],
          [1250, '1,250 gal'],
          [2500, '2,500 gal'],
        ]
      : [
          [1000, '1,000 sq ft'],
          [4000, '4,000 sq ft'],
          [10890, '¼ acre'],
        ]

  return (
    <details
      id="pdp-size-guide"
      className="scroll-mt-24 rounded-md border border-gray-200 bg-[#F8FAF8] p-3"
    >
      <summary className="cursor-pointer text-sm font-semibold text-brand-green-dark">
        Help me choose a tank or lawn size
      </summary>
      <div className="mt-3 space-y-3 text-sm text-gray-700">
        <label className="block font-medium" htmlFor="omega-mode">
          What are you treating?
        </label>
        <select
          id="omega-mode"
          value={mode}
          onChange={(e) => {
            setMode(e.target.value as OmegaMode)
            setSize('')
            setPlan('first')
          }}
          className="w-full rounded-md border-gray-300 bg-white text-sm"
        >
          <option value="tank">Hydroseeder slurry</option>
          <option value="lawn">Lawn / commercial turf spray</option>
        </select>
        {mode === 'tank' ? (
          <p>
            Published hydroseeding guidance: 1 gallon of concentrate per 500 gallons of slurry. Add
            Omega before the water so it coats seed and mulch.
          </p>
        ) : (
          <p>
            Summer maintenance: the lawn-program starting range is 6–8 fl oz per 1,000 sq ft. The
            package specifies 8 fl oz per 1,000 sq ft at 1:20 product to water. Soil conditions
            vary. Use{' '}
            <a className="font-medium text-brand-green-dark underline" href="/products/genesis/">
              Genesis
            </a>{' '}
            for spring soil preparation.
          </p>
        )}
        <label className="block font-medium" htmlFor="omega-size">
          {mode === 'tank' ? 'Tank slurry volume (gal)' : 'Lawn area (sq ft)'}
        </label>
        <input
          id="omega-size"
          type="number"
          min="1"
          step="any"
          inputMode="decimal"
          value={size}
          onChange={(e) => setSize(e.target.value)}
          placeholder={mode === 'tank' ? 'e.g. 500' : 'e.g. 4,000'}
          className="w-full rounded-md border-gray-300 bg-white text-sm"
        />
        <div className="flex flex-wrap gap-2">
          {presets.map(([value, name]) => (
            <button
              type="button"
              key={value}
              onClick={() => setSize(String(value))}
              className="rounded border border-gray-300 bg-white px-3 py-1 text-xs font-medium"
            >
              {name}
            </button>
          ))}
        </div>
        {mode === 'lawn' && (
          <>
            <label className="block font-medium" htmlFor="omega-sprayer">
              Do you already have a sprayer?
            </label>
            <select
              id="omega-sprayer"
              value={ownsSprayer ? 'yes' : 'no'}
              onChange={(e) => setOwnsSprayer(e.target.value === 'yes')}
              className="w-full rounded-md border-gray-300 bg-white text-sm"
            >
              <option value="yes">Yes — refill concentrate</option>
              <option value="no">No — start with a hose-end Sprayer Quart</option>
            </select>
          </>
        )}
        {amounts && (
          <div
            className="space-y-2 rounded-md border border-[#2C5234]/15 bg-white p-3"
            aria-live="polite"
          >
            <p className="font-semibold text-brand-green-dark">
              {mode === 'tank' ? 'One tank' : 'One application'}: about {ounces(amounts.first)}{' '}
              concentrate
            </p>
            {mode === 'lawn' && amounts.rangeMin !== null && amounts.season !== null && (
              <>
                <p>
                  Program starting range for your lawn: {ounces(amounts.rangeMin)}–
                  {ounces(amounts.first)}. Pack guidance uses the package-label amount.
                </p>
                <label className="block font-medium" htmlFor="omega-plan">
                  Size for
                </label>
                <select
                  id="omega-plan"
                  value={plan}
                  onChange={(e) => setPlan(e.target.value as typeof plan)}
                  className="w-full rounded-md border-gray-300 bg-white text-sm"
                >
                  <option value="first">One application</option>
                  <option value="season">Summer: 4 applications</option>
                </select>
                <p>
                  Four monthly summer applications: about {ounces(amounts.season)} total at the
                  label rate.
                </p>
              </>
            )}
            {selection ? (
              <>
                <p className="font-medium">
                  Recommended pack{selection.packs.length > 1 ? 's' : ''} ·{' '}
                  {dollars(selection.cost)}
                </p>
                {selection.packs.map((pack) => (
                  <button
                    type="button"
                    key={pack.variantGid}
                    onClick={() => onChoose(pack.variantGid!, pack.quantity)}
                    className="block w-full rounded-md border border-brand-green-dark px-3 py-2 text-left font-semibold text-brand-green-dark hover:bg-gray-50"
                  >
                    Choose {pack.quantity} × {pack.label} · {dollars(pack.subtotal)}
                  </button>
                ))}
                {selection.packs.length > 1 && (
                  <p className="text-xs">Select and add each recommended pack separately.</p>
                )}
                <p className="text-xs">
                  About {ounces(selection.excess)} concentrate remaining after this plan.
                </p>
              </>
            ) : (
              <p>A recommended pack is unavailable. Check the sizes below.</p>
            )}
          </div>
        )}
      </div>
    </details>
  )
}
