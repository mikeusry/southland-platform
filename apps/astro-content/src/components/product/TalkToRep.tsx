import { useRef, useState } from 'react'
import {
  isBot,
  submitLead,
  submitConfirmedLead,
  trackEmailSubmitted,
  trackRepFormOpened,
  trackRepFormSubmitted,
} from '../../lib/leadCapture'

interface TalkToRepProps {
  /** Product name to pre-fill */
  productName: string
  /** Shopify product handle */
  productHandle: string
  /** Whether this is a commercial/B2B product page */
  isCommercial?: boolean
  /** Button label. Default is honest — this opens a human, not the mix-rate box. */
  buttonLabel?: string
  idPrefix?: string
  onSubmittingChange?: (submitting: boolean) => void
  houseQuote?: {
    kind?: 'bob' | 'litter-life' | 'catalyst' | 'port' | 'd2'
    variantId: string
    sku?: string | null
    pack: string
    quantity: number
    price: string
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
}

export default function TalkToRep({
  productName,
  productHandle,
  isCommercial = false,
  buttonLabel = 'Still stuck? Ask us',
  houseQuote,
  idPrefix = 'rep',
  onSubmittingChange,
}: TalkToRepProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState(false)
  const inFlight = useRef(false)
  const operationQuote = houseQuote?.kind === 'port' || houseQuote?.kind === 'd2'
  const extendedQuote = houseQuote?.kind === 'litter-life' || houseQuote?.kind === 'catalyst'

  function handleOpen() {
    setIsOpen(true)
    trackRepFormOpened('talk_to_rep', 'button')
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    if (isBot(fd) || inFlight.current || submitted) return

    inFlight.current = true
    setSubmitting(true)
    onSubmittingChange?.(true)
    setSubmitError(false)

    const email = fd.get('email') as string
    const firstName = fd.get('first_name') as string
    const lastName = fd.get('last_name') as string
    const phone = fd.get('phone') as string
    const company = fd.get('company') as string
    const message = fd.get('message') as string

    const quoteDetails = houseQuote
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
    const lead = {
      leadType: 'lead_magnet' as const,
      formType: isCommercial ? ('distribution' as const) : ('contact' as const),
      email,
      firstName: firstName || null,
      lastName: lastName || null,
      phone: phone || null,
      company: company || null,
      message: [`Product inquiry: ${productName} (${productHandle}).`, quoteDetails, message]
        .filter(Boolean)
        .join('\n'),
    }
    try {
      if (houseQuote) await submitConfirmedLead(lead)
      else submitLead(lead)
      trackRepFormSubmitted('talk_to_rep', productName, !!company)
      trackEmailSubmitted('talk_to_rep', !!phone, !!firstName)
      setSubmitted(true)
    } catch {
      setSubmitError(true)
    } finally {
      inFlight.current = false
      setSubmitting(false)
      onSubmittingChange?.(false)
    }
  }

  if (submitted) {
    return (
      <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-center">
        <svg
          className="mx-auto h-8 w-8 text-[#44883E]"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
        <p className="mt-2 font-heading text-sm uppercase text-[#2C5234]">
          {houseQuote ? 'Quote request received' : 'We’ll be in touch!'}
        </p>
        <p className="mt-1 text-xs text-gray-600">
          {houseQuote
            ? 'Our team will review your delivered quote request.'
            : `We’ll reach out about ${productName} within 2 business hours.`}
        </p>
      </div>
    )
  }

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={handleOpen}
        className="flex w-full items-center justify-center gap-2 rounded-md border border-[#2C5234] px-4 py-2.5 text-sm font-semibold text-[#2C5234] transition-colors hover:bg-[#2C5234] hover:text-white"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
          />
        </svg>
        {buttonLabel}
      </button>
    )
  }

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h4 className="text-sm font-semibold text-[#2C5234]">
          {houseQuote
            ? houseQuote.kind === 'catalyst' || operationQuote
              ? 'Get a commercial quote'
              : 'Get a house quote'
            : `Get help with ${productName}`}
        </h4>
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="text-gray-400 hover:text-gray-600"
          aria-label="Close"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <input name="website" style={{ display: 'none' }} tabIndex={-1} autoComplete="off" />

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor={`${idPrefix}-first-name`}
              className="mb-1 block text-xs font-semibold text-gray-700"
            >
              First Name <span className="text-red-500">*</span>
            </label>
            <input
              id={`${idPrefix}-first-name`}
              name="first_name"
              type="text"
              required
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-[#44883E] focus:outline-none focus:ring-1 focus:ring-[#44883E]"
            />
          </div>
          <div>
            <label
              htmlFor={`${idPrefix}-last-name`}
              className="mb-1 block text-xs font-semibold text-gray-700"
            >
              Last Name <span className="text-red-500">*</span>
            </label>
            <input
              id={`${idPrefix}-last-name`}
              name="last_name"
              type="text"
              required
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-[#44883E] focus:outline-none focus:ring-1 focus:ring-[#44883E]"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-email`}
            className="mb-1 block text-xs font-semibold text-gray-700"
          >
            Email <span className="text-red-500">*</span>
          </label>
          <input
            id={`${idPrefix}-email`}
            name="email"
            type="email"
            required
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-[#44883E] focus:outline-none focus:ring-1 focus:ring-[#44883E]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor={`${idPrefix}-phone`}
              className="mb-1 block text-xs font-semibold text-gray-700"
            >
              Phone {isCommercial && <span className="text-red-500">*</span>}
            </label>
            <input
              id={`${idPrefix}-phone`}
              name="phone"
              type="tel"
              required={isCommercial}
              placeholder="Optional"
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-[#44883E] focus:outline-none focus:ring-1 focus:ring-[#44883E]"
            />
          </div>
          <div>
            <label
              htmlFor={`${idPrefix}-company`}
              className="mb-1 block text-xs font-semibold text-gray-700"
            >
              Company {isCommercial && <span className="text-red-500">*</span>}
            </label>
            <input
              id={`${idPrefix}-company`}
              name="company"
              type="text"
              required={isCommercial}
              placeholder={isCommercial ? '' : 'Optional'}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-[#44883E] focus:outline-none focus:ring-1 focus:ring-[#44883E]"
            />
          </div>
        </div>

        {houseQuote && (
          <div className="space-y-3">
            <div className="space-y-1 rounded bg-gray-50 p-2 text-sm">
              <p>
                {houseQuote.quantity > 0
                  ? `Selected: ${houseQuote.pack} × ${houseQuote.quantity} · ${houseQuote.price} per pack`
                  : `Sizing help requested: ${houseQuote.pack}`}
              </p>
              {houseQuote.otherPacks?.map((pack) => (
                <p key={pack.variantId}>
                  {pack.pack} × {pack.quantity} · {pack.price} per pack
                </p>
              ))}
            </div>
            <label className="block text-xs font-semibold">
              Delivery ZIP *
              <input
                name="delivery_zip"
                type="text"
                inputMode="numeric"
                autoComplete="postal-code"
                pattern="[0-9]{5}(-[0-9]{4})?"
                maxLength={10}
                required
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              />
            </label>
            {operationQuote ? (
              <>
                <label className="block text-xs font-semibold">
                  {houseQuote.kind === 'port'
                    ? 'Vault count, capacity and pump schedule'
                    : 'Facility, surface use and current consumption'}
                  <input
                    name="operation"
                    type="text"
                    maxLength={240}
                    className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-xs font-semibold">
                  Intended application
                  <select
                    name="application"
                    className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                    defaultValue=""
                  >
                    <option value="">Select or describe below</option>
                    {houseQuote.kind === 'port' ? (
                      <>
                        <option value="Standard vault treatment">Standard vault treatment</option>
                        <option value="Increased traffic">Increased traffic</option>
                        <option value="Other or nonstandard">Other or nonstandard</option>
                      </>
                    ) : (
                      <>
                        <option value="Food-contact sanitizing">Food-contact sanitizing</option>
                        <option value="Non-food-contact sanitizing">
                          Non-food-contact sanitizing
                        </option>
                        <option value="Disinfection or other">Disinfection or other use</option>
                      </>
                    )}
                  </select>
                </label>
                <label className="block text-xs font-semibold">
                  Existing dealer or source
                  <input
                    name="dealer"
                    type="text"
                    maxLength={120}
                    className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-xs font-semibold">
                  Recurring requirement
                  <input
                    name="recurring"
                    type="text"
                    maxLength={120}
                    className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                  />
                </label>
              </>
            ) : (
              <>
                <label className="block text-xs font-semibold">
                  Number of houses
                  <input
                    name="houses"
                    defaultValue={houseQuote.houses}
                    type="number"
                    min={1}
                    step={1}
                    className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-xs font-semibold">
                  Actual water use, if known
                  <input
                    name="water_use"
                    defaultValue={houseQuote.waterUse}
                    type="text"
                    maxLength={120}
                    placeholder="Gallons per house per day (or describe)"
                    className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                  />
                </label>
              </>
            )}
            {extendedQuote && (
              <>
                {houseQuote.kind === 'litter-life' ? (
                  <label className="block text-xs font-semibold">
                    Total house floor area (sq ft)
                    <input
                      name="house_area"
                      type="number"
                      min={1}
                      step="any"
                      defaultValue={houseQuote.area}
                      className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                    />
                  </label>
                ) : (
                  <label className="block text-xs font-semibold">
                    Medicator / application setup
                    <input
                      name="medicator"
                      type="text"
                      maxLength={120}
                      placeholder="Ratio or direct mixing; unsure is fine"
                      className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                    />
                  </label>
                )}
                <label className="block text-xs font-semibold">
                  Existing dealer or current source
                  <input
                    name="dealer"
                    type="text"
                    maxLength={120}
                    className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-xs font-semibold">
                  Recurring requirement
                  <input
                    name="recurring"
                    type="text"
                    maxLength={120}
                    placeholder="One time, per flock, or expected cadence"
                    className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                  />
                </label>
              </>
            )}
            <label className="block text-xs font-semibold">
              When do you need it?
              <input
                name="timing"
                type="text"
                maxLength={120}
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              />
            </label>
          </div>
        )}
        {submitError && (
          <p role="alert" className="text-sm text-red-700">
            We could not confirm your request. Please call 800-608-3755 or try again.
          </p>
        )}

        <div>
          <label
            htmlFor={`${idPrefix}-message`}
            className="mb-1 block text-xs font-semibold text-gray-700"
          >
            Message
          </label>
          <textarea
            id={`${idPrefix}-message`}
            name="message"
            rows={2}
            defaultValue={houseQuote ? '' : `I have a question about ${productName}`}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-[#44883E] focus:outline-none focus:ring-1 focus:ring-[#44883E]"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-md bg-[#2C5234] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-green-800 disabled:opacity-50"
        >
          {submitting ? 'Sending...' : houseQuote ? 'Request delivered quote' : 'Send Message'}
        </button>

        {!houseQuote && (
          <p className="text-center text-xs text-gray-400">
            Average response: under 2 business hours
          </p>
        )}
      </form>
    </div>
  )
}
