import { useState } from 'react'
import { genesisAmounts, genesisPackSelection } from '../../lib/genesisSizing'
import type { LawnCondition, LawnSizeVariant } from '../../lib/genesisSizing'

interface Props {
  variants: LawnSizeVariant[]
  onChoose: (id: string, quantity: number) => void
}

const ounces = (value: number) => `${Number(value.toFixed(1))} fl oz`
const dollars = (value: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value)

export const productHandle = 'genesis'

export default function GenesisSizeGuide({ variants, onChoose }: Props) {
  const [condition, setCondition] = useState<LawnCondition>('residential')
  const [area, setArea] = useState('')
  const [ownsSprayer, setOwnsSprayer] = useState(true)
  const [plan, setPlan] = useState<'first' | 'seasonMin' | 'seasonMax'>('first')
  const amounts = genesisAmounts(Number(area), condition)
  const selection = amounts && genesisPackSelection(amounts[plan], variants, ownsSprayer)

  return (
    <details
      id="pdp-size-guide"
      className="scroll-mt-24 rounded-md border border-gray-200 bg-[#F8FAF8] p-3"
    >
      <summary className="cursor-pointer text-sm font-semibold text-brand-green-dark">
        Help me choose a lawn size
      </summary>
      <div className="mt-3 space-y-3 text-sm text-gray-700">
        <p>
          Prepare your soil in spring. Choose a starting range for your lawn and plan for 3–4
          applications.
        </p>
        <label className="block font-medium" htmlFor="genesis-condition">
          Soil condition
        </label>
        <select
          id="genesis-condition"
          value={condition}
          onChange={(e) => setCondition(e.target.value as LawnCondition)}
          className="w-full rounded-md border-gray-300 bg-white text-sm"
        >
          <option value="residential">Established lawn</option>
          <option value="new-construction">Severely depleted / new construction</option>
        </select>
        <label className="block font-medium" htmlFor="genesis-area">
          Lawn area (sq ft)
        </label>
        <input
          id="genesis-area"
          type="number"
          min="1"
          step="any"
          inputMode="decimal"
          value={area}
          onChange={(e) => setArea(e.target.value)}
          placeholder="e.g. 10,890"
          className="w-full rounded-md border-gray-300 bg-white text-sm"
        />
        <div className="flex flex-wrap gap-2">
          {[
            [10890, '¼ acre'],
            [21780, '½ acre'],
            [43560, '1 acre'],
          ].map(([value, name]) => (
            <button
              type="button"
              key={value}
              onClick={() => setArea(String(value))}
              className="rounded border border-gray-300 bg-white px-3 py-1 text-xs font-medium"
            >
              {name}
            </button>
          ))}
        </div>
        <label className="block font-medium" htmlFor="genesis-sprayer">
          Do you already have a sprayer?
        </label>
        <select
          id="genesis-sprayer"
          value={ownsSprayer ? 'yes' : 'no'}
          onChange={(e) => setOwnsSprayer(e.target.value === 'yes')}
          className="w-full rounded-md border-gray-300 bg-white text-sm"
        >
          <option value="yes">Yes — refill concentrate</option>
          <option value="no">No — start with a hose-end Sprayer Quart</option>
        </select>
        {amounts && (
          <div
            className="space-y-2 rounded-md border border-[#2C5234]/15 bg-white p-3"
            aria-live="polite"
          >
            <p className="font-semibold text-brand-green-dark">
              One application: about {ounces(amounts.first)}
            </p>
            <p>
              Starting range: {amounts.rateLabel} ({ounces(amounts.rangeMin)}–
              {ounces(amounts.rangeMax)} for your lawn). Estimates use the midpoint; soil conditions
              vary.
            </p>
            <label htmlFor="genesis-plan" className="block font-medium">
              Size for
            </label>
            <select
              id="genesis-plan"
              value={plan}
              onChange={(e) => setPlan(e.target.value as typeof plan)}
              className="w-full rounded-md border-gray-300 bg-white text-sm"
            >
              <option value="first">One application</option>
              <option value="seasonMin">Spring: 3 applications</option>
              <option value="seasonMax">Spring: 4 applications</option>
            </select>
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
            <p className="border-t border-gray-100 pt-2">
              <strong>Spring season (3–4 applications):</strong> about {ounces(amounts.seasonMin)}–
              {ounces(amounts.seasonMax)} total
              {condition === 'new-construction'
                ? ', including the first two at the higher rate'
                : ''}
              .
            </p>
            <p className="text-xs">
              The lawn program is a starting range. Follow your package mixing directions.{' '}
              <a href="#calculator" className="font-medium text-brand-green-dark underline">
                Full calculator for commercial turf and stock on hand.
              </a>
            </p>
          </div>
        )}
      </div>
    </details>
  )
}
