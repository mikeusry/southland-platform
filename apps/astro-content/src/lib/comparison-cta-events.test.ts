import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { beforeEach, test } from 'node:test'
import { trackComparisonCtaClicked, trackComparisonNextProductClicked } from './leadCapture'

/**
 * Compare tool: the "View Genesis" (Buy next) link must not fire the cart CTA
 * event, and the main product button must keep firing it unchanged.
 */

type Evt = { event: string; [key: string]: unknown }
const w = globalThis as unknown as { window?: { dataLayer?: Evt[] } }

beforeEach(() => {
  w.window = { dataLayer: [] }
})

test('main product button event is unchanged', () => {
  trackComparisonCtaClicked('cart')
  assert.deepEqual(w.window!.dataLayer, [{ event: 'comparison_cta_clicked', cta_type: 'cart' }])
})

test('buy-next link fires its own event, not the cart event', () => {
  trackComparisonNextProductClicked('genesis')
  assert.deepEqual(w.window!.dataLayer, [
    { event: 'comparison_next_product_clicked', product_handle: 'genesis' },
  ])
})

test('ComparisonTool wires the main button to cart and buy-next to its own event', () => {
  const src = readFileSync(
    new URL('../components/calculators/ComparisonTool.tsx', import.meta.url),
    'utf8'
  )
  const main = src.match(
    /href=\{`\/products\/\$\{result\.biologicalProduct\.handle\}\/`\}\s*onClick=\{\(\) => (.+?)\}\n/
  )
  const next = src.match(
    /href=\{`\/products\/\$\{result\.nextProduct\.handle\}\/`\}\s*onClick=\{\(\) => (.+?)\}\n/
  )
  assert.equal(main?.[1], "trackComparisonCtaClicked('cart')")
  assert.equal(next?.[1], 'trackComparisonNextProductClicked(result.nextProduct!.handle)')
  assert.equal(src.match(/trackComparisonCtaClicked\('cart'\)/g)?.length, 1)
})
