# BrickOps Public Website — Screenshot-Based Premium UI Review

Date: 2026-08-18

Scope: Public-facing homepage screenshots supplied from the local BrickOps build, plus shared public header/footer and homepage pricing preview.

## Executive assessment

The existing implementation was clean, credible and production-usable, but it read visually as a strong early-stage B2B SaaS/MVP rather than a premium product website. The main cause was repetition: after a strong hero, most sections used the same pattern of heading + paragraph + bordered white cards with large empty areas and limited real-product storytelling.

The premium UI pass preserves the certified commercial and functional behavior while changing visual composition, hierarchy and page rhythm.

## Section review and implemented improvements

### 1. Header

Observed:
- Clean and functional.
- Slight container/alignment mismatch with the wider homepage composition.
- CTA hierarchy was good but visually basic.

Implemented:
- Unified 1280px layout rhythm across header, homepage and footer.
- Refined sticky backdrop/shadow behavior.
- Strengthened brand typography and CTA polish without changing navigation behavior or accessibility controls.

### 2. Hero

Observed:
- Strongest existing section.
- Product value was clear and the real BrickOps dashboard provided credibility.
- Copy was slightly dense and the right-side image frame could carry more product storytelling.

Implemented:
- Shorter, stronger headline.
- Improved typography scale and whitespace.
- Layered dashboard presentation with subtle grid/glow treatment.
- Added operating-picture context and compact product status cards.
- Retained Start Free, Demo, FREE ₹0/no-card and pricing paths.

### 3. Trust / capability strip

Observed:
- Existing strip was text-only and visually passive.

Implemented:
- Replaced with a connected factory flow:
  Materials → Production → Finished Stock → Sales → Payments → Reports.
- Added icons and visual directional continuity.

### 4. Owner questions / pain-point section

Observed:
- Important content, but six equal white cards created visual repetition.
- Large gray section felt sparse rather than premium.

Implemented:
- Converted into a two-column storytelling section.
- Added sticky explanatory narrative on desktop.
- Introduced numbered question tiles with varied spans.
- Added a clearer Before BrickOps / With BrickOps comparison panel.

### 5. Product / features

Observed:
- Seven near-identical feature cards looked like a generic component grid.
- Too little visual product proof after the hero.

Implemented:
- Reframed section around “See the product, not just a feature list.”
- Added three larger featured workflow panels with module-specific visual assets.
- Used differentiated dark/light card treatment and bento-style composition.
- Kept secondary modules in smaller supporting cards.
- Preserved every feature route and capability description.

### 6. How It Works

Observed:
- Dark contrast was good.
- Three cards were still structurally repetitive and disconnected.

Implemented:
- Kept the dark premium section.
- Replaced boxed cards with a visually connected three-step progress flow.
- Added directional line and stronger step numbering.
- Preserved Start Free and Demo actions.

### 7. Team / role section

Observed:
- Four equal cards repeated the same visual pattern as other sections.

Implemented:
- Converted role information into a compact responsibility matrix.
- Combined the role and responsive/mobile story into one section to reduce page length and repetition.

### 8. Mobile / responsive product story

Observed:
- Previous standalone phone illustration appeared more generic than the real dashboard screenshot.

Implemented:
- Replaced the generic mobile illustration as the primary visual with the real sanitized BrickOps dashboard composition.
- Added responsive workspace context and practical UX proof points.

### 9. Record integrity / trust

Observed:
- “Operational visibility without absolute promises” was technically careful but sounded like internal/compliance copy.
- Four small cards floated in too much empty white space.

Implemented:
- Rewritten as customer-facing value: “Records you can trust” and “Know what changed — and keep the history behind it.”
- Consolidated into one premium gradient panel with four proof points.
- Preserved the actual supported claims around role access, plant context, transaction history and reversal-aware corrections.

### 10. Pricing preview

Observed:
- Pricing fallback was technically correct but visually dominant and too engineering-oriented.
- “Billing system remains the source of truth” was internal terminology for a marketing page.

Implemented:
- Kept fail-safe behavior: no stale or invented paid pricing.
- Preview fallback is now a compact customer-facing notice.
- FREE ₹0/no-card remains prominent.
- Full pricing fallback uses plain customer language rather than internal billing architecture wording.

### 11. FAQ

Observed:
- Questions looked like passive input fields with weak expand/collapse affordance.

Implemented:
- Added visible + affordance with open-state rotation.
- Improved grouping, border hierarchy, spacing and text layout.
- Preserved native `details/summary` semantics.

### 12. Final CTA

Observed:
- Functionally correct but visually generic.

Implemented:
- Stronger dark gradient composition.
- Improved headline hierarchy and CTA balance.
- Preserved Start Free, Pricing, Demo and optional WhatsApp path.

### 13. Footer

Observed:
- Clean but basic, with limited conversion support.

Implemented:
- Added clearer product/company/get-started hierarchy.
- Added FREE ₹0/no-card trust badge.
- Added Start Free, Demo and Login paths.
- Unified footer width and spacing with the redesigned homepage.

## Non-negotiables preserved

- FREE remains a real ₹0 plan.
- No card required for FREE.
- Paid pricing remains server/public-price driven.
- No fabricated paid prices.
- Start Free route remains `/register?plan=FREE`.
- Pricing, Demo, Login, feature routes and anchor navigation remain intact.
- Existing mobile-menu focus management remains intact.
- No authenticated ERP modules were redesigned in this change.
- No backend billing or subscription behavior was changed.

## Required verification before merge

1. Frontend TypeScript/build.
2. Full frontend test suite.
3. MarketingHeader accessibility tests.
4. PublicPricing P2A-03 regression tests.
5. Desktop screenshots at 1440×900 for the full homepage.
6. Mobile screenshots at 390×844 for hero, navigation, feature composition, pricing fallback and FAQ.
7. Confirm no horizontal overflow at 360px/390px.
8. Confirm product SVGs/images load correctly.
9. Confirm all homepage CTAs and anchors retain their existing destinations.
