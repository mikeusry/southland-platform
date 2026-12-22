# Southland Platform

## Model declaration
- Codex routine for day-to-day work, Codex complex for cross-system checkout/attribution. Claude incumbent for established terminal workflow; Claude focused or complex candidates for approved evaluations. Gemini Review/Strategy for proposals, Fast/Multimodal for visual/text triage; Grok local reviewer for regressions. Resolve role to exact model ID using the single global policy and declare actual running model/effort. Do not activate candidate model changes before approval.

Turborepo hosting Southland Organics content and commerce surfaces. `apps/astro-content/` uses Astro 5 SSR, Cloudflare and TinaCMS. Shopify is the commerce channel. Nexus owns operational data. `apps/persona-worker/` handles CDP scoring; `apps/shopify-app/` is the Shopify embedded app. Shared packages live in `packages/`.

## Commands and checks
- CI uses Node 20, root package manager `pnpm@9.15.0`; use `pnpm install --frozen-lockfile`, `pnpm check`, and `pnpm --filter @southland/astro-content dev` (port 4400).
- Build with `pnpm --filter @southland/astro-content build` or the relevant CI/Turbo workflow. `pnpm check` includes lint, typecheck and format checking. `apps/shopify-app/package.json` has its own Node compatibility range; check before changing it.
- Deployment behavior is defined by `.github/workflows/deploy.yml` and `apps/astro-content/astro.config.mjs`. Do not publish, change DNS or commerce/auth configuration without authorization.

## Website and tracking
- Source routes and middleware under `apps/astro-content/src/` define current ownership. Preserve canonical apex redirects and routes, sitemap and checkout behavior. Astro serves the live homepage/catalog/cart; checkout uses Shopify `cart.checkoutUrl` at `shop.southlandorganics.com`. Historical migration phases are in `docs/STATUS-HISTORY.md`. Preserve Dash SSO admin behavior in `src/lib/dash-admin.ts`.
- Maintain first-party attribution and click IDs through cart, Shopify checkout and Nexus. Read `src/lib/cart.ts`, `src/lib/leadCapture.ts` and actual layout/middleware for changes. Preserve tracking across navigation and checkout, verify with focused tests and coordinate measurement changes with Mothership.
- Use `PERSONA_CONFIG` and `PersonaId` in `apps/astro-content/src/lib/persona.ts` as the canonical roster. Preserve existing persona components, content schema, Cloudinary utilities and approved brand assets. Content should use evidence-based product claims. Verify current lead capture endpoint/types from Nexus; preserve the existing honeypot and fire-and-forget behavior, `/api/leads` and newsletter `/api/subscribe`, and GTM, Meta Pixel, point.dog and click-ID tags in BaseLayout.
- Use the approved Southland design/SEO skill, and consult `apps/astro-content/.claude-context.md` and `apps/persona-worker/.claude-context.md` only for verified component details. The old `.Codex-context.md` paths are historical.
- Current ESP is Customer.io. Historical Klaviyo flow roadmap and launch tasks belong in domain history, not active setup. Administrative auth comes from current code and configuration; never document a plaintext password. Read explicit task scope and preserve Mike’s assignment authority. Follow the shared worktree and current-head Guardian policy. Agents open draft PRs; Mike merges unless he expressly authorizes that specific merge. Agents never push main or deploy manually.
