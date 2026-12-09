import { defineCollection, z } from 'astro:content'

// Episode schema - full podcast episode with all metadata
// Note: slug is auto-generated from filename in Astro v5
const episodesCollection = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    episodeNumber: z.number(),
    season: z.number().optional().default(1),
    publishDate: z.coerce.date(),
    description: z.string(),
    longDescription: z.string().optional(),

    // Media
    muxPlaybackId: z.string().optional(),
    audioUrl: z.string().optional(),
    audioFileSize: z.number().optional(), // bytes, for RSS enclosure length
    youtubeUrl: z.string().optional(),
    applePodcastUrl: z.string().optional(),
    spotifyUrl: z.string().optional(),
    thumbnail: z.string().optional(),
    coverImage: z.string().optional(), // Cloudinary public ID (relative to Southland Website/)
    duration: z.string(), // "45:32" format
    durationSeconds: z.number(),

    // Chapters with timestamps
    chapters: z
      .array(
        z.object({
          time: z.number(), // seconds
          title: z.string(),
        })
      )
      .optional()
      .default([]),

    // Guests (inline or reference)
    guests: z
      .array(
        z.object({
          name: z.string(),
          slug: z.string(),
          role: z.string().optional(),
          bio: z.string().optional(),
          photo: z.string().optional(),
          links: z
            .object({
              website: z.string().optional(),
              linkedin: z.string().optional(),
              twitter: z.string().optional(),
            })
            .optional(),
        })
      )
      .optional()
      .default([]),

    // Topics/Tags
    topics: z.array(z.string()).optional().default([]),

    // Hook - curiosity-inducing one-liner for episode cards
    hook: z.string().optional(),

    // Related content
    relatedProducts: z
      .array(
        z.object({
          slug: z.string(),
          name: z.string(),
          cta: z.string().optional(),
        })
      )
      .optional()
      .default([]),
    relatedBlogPosts: z
      .array(
        z.object({
          slug: z.string(),
          title: z.string(),
        })
      )
      .optional()
      .default([]),
    relatedEpisodes: z.array(z.string()).optional().default([]),

    // Transcript with timestamps
    transcript: z
      .array(
        z.object({
          time: z.number(), // seconds
          speaker: z.string(),
          text: z.string(),
        })
      )
      .optional()
      .default([]),

    // SEO
    metaTitle: z.string().optional(),
    metaDescription: z.string().optional(),
    ogImage: z.string().optional(),

    // FAQ — sourced from "People Also Ask" in pre-production brief.
    // Rendered in HTML body + emitted as FAQPage JSON-LD for AI citation.
    faq: z
      .array(
        z.object({
          question: z.string(),
          answer: z.string(),
        })
      )
      .optional()
      .default([]),

    // Status
    draft: z.boolean().optional().default(false),
  }),
})

// Guest schema - for guest directory
// Note: slug is auto-generated from filename in Astro v5
const guestsCollection = defineCollection({
  type: 'content',
  schema: z.object({
    name: z.string(),
    role: z.string().optional(),
    company: z.string().optional(),
    bio: z.string(),
    photo: z.string().optional(),
    links: z
      .object({
        website: z.string().optional(),
        linkedin: z.string().optional(),
        twitter: z.string().optional(),
        instagram: z.string().optional(),
      })
      .optional(),
    episodes: z.array(z.string()).optional().default([]),
    featured: z.boolean().optional().default(false),
  }),
})

// Topic schema - shared taxonomy across podcast, blog, segments
// Note: slug is auto-generated from filename in Astro v5
const topicsCollection = defineCollection({
  type: 'content',
  schema: z.object({
    name: z.string(),
    description: z.string(),
    icon: z.string().optional(),
    relatedTopics: z.array(z.string()).optional().default([]),
    relatedProducts: z.array(z.string()).optional().default([]),
    segment: z.enum(['poultry', 'turf', 'agriculture', 'general']).optional().default('general'),
    // SEO fields
    metaTitle: z.string().optional(),
    metaDescription: z.string().optional(),
    keywords: z.array(z.string()).optional(),
    ogImage: z.string().optional(),
  }),
})

// Blog posts schema - migrated from Shopify (E-E-A-T optimized)
// Note: slug is auto-generated from filename in Astro v5
const blogCollection = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    publishDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(), // For "Last updated" display
    description: z.string(),
    // Document <title> and meta description. The on-page H1 stays `title`
    // and the deck under it stays `description`.
    seoTitle: z.string().optional(),
    seoDescription: z.string().optional(),
    // E-E-A-T: Author and Reviewer as team member slugs
    author: z.string().optional(), // Team member slug (e.g., "mike-usry")
    reviewer: z.string().optional(), // Team member who reviewed/fact-checked
    // Content classification
    tags: z.array(z.string()).optional().default([]),
    segment: z.enum(['poultry', 'turf', 'agriculture', 'general']).optional().default('general'),
    featuredImage: z.string().optional(),
    // Video embeds (Mux playback IDs — migrated from Wistia/Gumlet)
    muxPlaybackIds: z.array(z.string()).optional().default([]),
    muxThumbnailUrl: z.string().optional(), // Custom poster for the Mux player; falls back to featuredImage then Mux auto-thumb
    // Parallel to muxPlaybackIds — ISO duration for VideoObject schema
    videoDurationSeconds: z.array(z.number()).optional(),
    draft: z.boolean().optional().default(false),
    // Set only when the 28-day Search Console window has no impressions for this URL.
    noindex: z.boolean().optional().default(false),
    // Shopify migration fields
    shopifyId: z.union([z.number(), z.string()]).optional(),
    shopifyHandle: z.string().optional(),
    // Legacy field mapping
    topics: z.array(z.string()).optional().default([]),
    relatedProducts: z.array(z.string()).optional().default([]),
    relatedEpisodes: z.array(z.string()).optional().default([]),
  }),
})

// Team members schema - for about pages and blog author pages (E-E-A-T optimized)
// Note: slug is auto-generated from filename in Astro v5
const teamCollection = defineCollection({
  type: 'content',
  schema: z.object({
    name: z.string(),
    role: z.string(),
    bio: z.string(),
    photo: z.string().optional(), // Cloudinary public ID
    email: z.string().optional(),
    phone: z.string().optional(),
    links: z
      .object({
        linkedin: z.string().optional(),
        twitter: z.string().optional(),
        website: z.string().optional(),
        youtube: z.string().optional(),
      })
      .optional(),
    // E-E-A-T fields for author credibility
    credentials: z.array(z.string()).optional().default([]), // Certifications, degrees, awards
    expertiseAreas: z
      .array(
        z.enum([
          'poultry',
          'turf',
          'agriculture',
          'soil-health',
          'organic-farming',
          'waste-management',
          'operations',
        ])
      )
      .optional()
      .default([]),
    yearsExperience: z.number().optional(), // Years in the industry
    isAuthor: z.boolean().optional().default(false), // Can author blog posts
    isReviewer: z.boolean().optional().default(false), // Can review/fact-check content
    // Display settings
    order: z.number().optional().default(99),
    featured: z.boolean().optional().default(false), // Show on homepage/contact
    active: z.boolean().optional().default(true), // Still with company

    // Extended Profile Fields (optional, for rich team pages)
    subtitle: z.string().optional(),
    hook: z.string().optional(),
    portraitBadge: z.string().optional(),
    credibilityStats: z.array(z.string()).optional().default([]),
    storySectionTitle: z.string().optional(),
    storyParagraphs: z.array(z.string()).optional().default([]),
    tieInHeading: z.string().optional(),
    tieInPoints: z.array(z.string()).optional().default([]),
    primaryCta: z
      .object({
        label: z.string(),
        url: z.string(),
      })
      .optional(),
    blogSectionTitle: z.string().optional(),
    heroImage: z.string().optional(), // Full Cloudinary public ID for wide hero background
  }),
})

// Shop Collections schema - SEO content for Shopify collection pages
// Note: slug is auto-generated from filename in Astro v5
const shopCollectionsCollection = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    handle: z.string(),
    persona: z.enum(['backyard', 'commercial', 'lawn']).nullable().optional().default(null),
    seoDescription: z.string().optional(),
    heroHeadline: z.string().optional(),
    heroSubheadline: z.string().optional(),
    heroImage: z.string().optional(),
    faq: z
      .array(
        z.object({
          question: z.string(),
          answer: z.string(),
        })
      )
      .optional()
      .default([]),
    // --- Non-commodity proof (Thursday Pulse #7b, 2026-05-27) ---
    // The commodity audit found all 17 collections are 🔴 (a model regenerates
    // generic category prose). These OPTIONAL fields let a collection carry the
    // proprietary proof Southland uniquely owns — outcome stats and a named
    // operation story a model cannot fabricate. Both are optional so the 17
    // existing files keep validating; a collection is "enriched" once filled
    // with REAL data sourced from Southland ops/sales (never invented — see the
    // scaffold doc docs/seo/collection-enrichment/ for what each needs).
    proofStats: z
      .array(
        z.object({
          value: z.string(), // e.g. "1,000+" — the proprietary number
          label: z.string(), // e.g. "commercial houses on program"
        })
      )
      .optional()
      .default([]),
    caseStory: z
      .object({
        operation: z.string(), // who: "a 5,000-bird layer operation in Georgia"
        challenge: z.string(), // the real problem they faced
        outcome: z.string(), // the measured result (settlement score, FCR, mortality...)
        quote: z.string().optional(), // optional verbatim customer quote
        attribution: z.string().optional(), // name/role/location for the quote
      })
      .optional(),
    // Optional Mux video for the case story (e.g. a Grower Spotlight). Pairs
    // with caseStory above — a published grower video is first-hand proof a
    // model can't fabricate.
    caseStoryVideoId: z.string().optional(),
    caseStoryVideoTitle: z.string().optional(),
  }),
})

// Homepage schema - all Reality Tunnel copy in one document
const tunnelSchema = z.object({
  heroBadge: z.string().optional(),
  heroHeadline: z.string(),
  heroSubheadline: z.string(),
  heroCTAs: z
    .array(
      z.object({
        label: z.string(),
        href: z.string(),
        style: z.enum(['primary', 'secondary']).default('primary'),
      })
    )
    .default([]),
  heroCredentials: z.array(z.string()).optional().default([]),
  productsHeadline: z.string(),
  productsSubheadline: z.string(),
  productFilter: z.enum(['poultry', 'lawn', 'featured']).default('featured'),
  trustStats: z.array(z.object({ value: z.string(), label: z.string() })).default([]),
  ctaHeadline: z.string(),
  ctaBody: z.string(),
  ctaPhone: z.string().optional(),
  ctaCTAs: z
    .array(
      z.object({
        label: z.string(),
        href: z.string(),
        style: z.enum(['primary', 'secondary']).default('primary'),
      })
    )
    .default([]),
})

const homepageCollection = defineCollection({
  type: 'content',
  schema: z.object({
    seoTitle: z.string(),
    seoDescription: z.string(),
    // Per-tunnel copy
    default: tunnelSchema,
    backyard: tunnelSchema,
    commercial: tunnelSchema,
    lawn: tunnelSchema,
    // Science section
    scienceHeadline: z.string().optional(),
    scienceSubheadline: z.string().optional(),
    scienceColumns: z
      .array(
        z.object({
          title: z.string(),
          body: z.string(),
        })
      )
      .optional()
      .default([]),
    // Benefits band
    benefitsHeadline: z.string().optional(),
    benefitsSubheadline: z.string().optional(),
    benefits: z
      .array(
        z.object({
          title: z.string(),
          body: z.string(),
        })
      )
      .optional()
      .default([]),
    // Trust section
    trustHeadline: z.string().optional(),
    trustSubheadline: z.string().optional(),
    trustLogos: z.array(z.string()).optional().default([]),
    trustMicrocopy: z.string().optional(),
    // Human section
    humanHeadline: z.string().optional(),
    humanSubheadline: z.string().optional(),
    humanBody: z.string().optional(),
    humanCTAs: z
      .array(
        z.object({
          label: z.string(),
          href: z.string(),
          style: z.enum(['primary', 'secondary']).default('primary'),
        })
      )
      .optional()
      .default([]),
    // Default-only sections
    decisionEngineHeadline: z.string().optional(),
    decisionEngineSubheadline: z.string().optional(),
    resourcesHeadline: z.string().optional(),
    resources: z
      .array(z.object({ title: z.string(), description: z.string(), href: z.string() }))
      .optional()
      .default([]),
  }),
})

// Products schema - links to Shopify products with editorial enrichment for PDP
// Two-tier rendering: full mode (MDX enriched) vs baseline (Shopify-only improved)
// Note: slug is auto-generated from filename in Astro v5
const productsCollection = defineCollection({
  type: 'content',
  schema: z.object({
    // --- Core (existing) ---
    name: z.string(),
    shopifyHandle: z.string(),
    segment: z.enum(['poultry', 'turf', 'agriculture', 'athletic']),
    shortDescription: z.string(),
    benefits: z.array(z.string()).optional().default([]),
    useCases: z.array(z.string()).optional().default([]),
    topics: z.array(z.string()).optional().default([]),
    featured: z.boolean().optional().default(false),

    // --- PDP Hero ---
    headline: z.string().optional(), // Benefit headline, not SKU name
    heroBullets: z.array(z.string()).optional().default([]),

    // --- SEO (editorial override) ---
    seoTitle: z.string().optional(), // <title> override
    seoDescription: z.string().optional(), // <meta description> override
    // Cross-domain canonical. Set ONLY when this product's search equity should
    // consolidate on another domain we own (e.g. a dedicated brand storefront).
    // The PDP stays live and keeps selling — this affects indexing, not serving.
    // Must be an absolute URL to a genuine equivalent of this page, or Google
    // ignores it. Leave unset for normal products.
    canonicalUrl: z.string().url().optional(),
    // Ad landing page for a product that already has a main PDP (same shopifyHandle).
    // Served only at its own filename URL, noindex, and kept out of the sitemap and
    // every on-site product listing. The feed / ads link to it; the site does not.
    adOnly: z.boolean().optional().default(false),
    // Limit the buy box and schema offers to these Shopify variant SKUs.
    // Empty = every variant. Used by ad pages that sell one or two sizes.
    variantSkus: z.array(z.string()).optional().default([]),

    // --- Video ---
    muxPlaybackId: z.string().optional(),
    videoTitle: z.string().optional(),
    youtubeId: z.string().optional(),
    youtubeTitle: z.string().optional(),

    // --- PAS Section ---
    problemHeadline: z.string().optional(),
    problemCards: z
      .array(
        z.object({
          title: z.string(),
          body: z.string(),
        })
      )
      .optional()
      .default([]),

    // --- Features/Benefits ---
    features: z
      .array(
        z.object({
          feature: z.string(),
          benefit: z.string(),
        })
      )
      .optional()
      .default([]),

    // --- Dosing (only for complex application products) ---
    dosingInstructions: z.string().optional(),
    applicationMethod: z.string().optional(),
    // Buy-box facts — shown next to Add to cart so mix rate / safety / coverage
    // are visible without scrolling. Max 4 short lines.
    buyBoxSpecs: z.array(z.string()).optional().default([]),
    // Shown under the size/variant picker (e.g. "All sizes are concentrate").
    buyBoxSizeNote: z.string().optional(),

    // --- Proof ---
    proofStats: z
      .array(
        z.object({
          value: z.string(),
          label: z.string(),
          source: z.string().optional(),
        })
      )
      .optional()
      .default([]),
    testimonials: z
      .array(
        z.object({
          quote: z.string(),
          name: z.string(),
          role: z.string().optional(),
        })
      )
      .optional()
      .default([]),

    // --- FAQ ---
    faq: z
      .array(
        z.object({
          question: z.string(),
          answer: z.string(),
        })
      )
      .optional()
      .default([]),
    allowFaqSchema: z.boolean().optional().default(true), // Editorial kill switch

    // --- Trust + Persona ---
    trustBadges: z.array(z.string()).optional().default([]),
    primaryPersona: z.string().optional(),
    guideName: z.string().optional(),
    guidePhoto: z.string().optional(), // Cloudinary public ID
    finalCtaBody: z.string().optional(), // Replaces the farm-oriented default in the PDP final CTA

    // --- Related ---
    relatedProductHandles: z.array(z.string()).optional().default([]),
    relatedBlogSlugs: z.array(z.string()).optional().default([]),

    // --- Image alt overrides ---
    imageAltOverrides: z.array(z.string()).optional().default([]),

    // --- Compliance / regulatory ---
    epaRegNumber: z.string().optional(),

    // --- Author / reviewer attribution (E-E-A-T) ---
    reviewerSlug: z.string().optional(), // team/{slug} entry
    reviewerLabel: z.string().optional().default('Reviewed by'),

    // --- Documentation downloads ---
    documents: z
      .array(
        z.object({
          label: z.string(),
          url: z.string(),
          type: z.enum(['pdf', 'doc', 'sds', 'label', 'protocol']).optional().default('pdf'),
        })
      )
      .optional()
      .default([]),

    // --- Bundle / cross-sell ---
    bundleHandles: z.array(z.string()).optional().default([]),
    bundleHeadline: z.string().optional(),
    bundleDescription: z.string().optional(),

    // --- Volume / tier pricing display (informational only — Shopify still owns commerce) ---
    volumeTiers: z
      .array(
        z.object({
          label: z.string(), // "Case", "Pallet", "Integrator pricing"
          quantity: z.string().optional(), // "2x2.5G or 4x1G", "40 cases", "—"
          price: z.string().optional(), // "$199", "Contact for quote"
          note: z.string().optional(),
        })
      )
      .optional()
      .default([]),

    // --- Application calculator (lookup table) ---
    calculatorType: z.enum(['orp-ph', 'dilution', 'coverage']).optional(),
  }),
})

export const collections = {
  episodes: episodesCollection,
  guests: guestsCollection,
  topics: topicsCollection,
  blog: blogCollection,
  team: teamCollection,
  products: productsCollection,
  shopCollections: shopCollectionsCollection,
  homepage: homepageCollection,
}
