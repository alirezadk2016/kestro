# Kestro's design system, and the rules a fix may not break

The full text is CLAUDE.md, "Design", "Pictures of machines are
photographs" and "Card artwork". This is the working summary.

## Tokens

- Colours (tailwind.config.ts): `brand-950` #0B1426 the navy surface and
  text, `brand-600` #1E40FF the primary, `brand-500` #3B82F6, `brand-300`
  #93AEFB the accent on navy; `ink-*` cool neutrals; `paper` #FFFFFF,
  `paper-dim` #F3F4F6 the light section.
- Type: Plus Jakarta Sans only. `t-display` 34→52, `t-h1` 30→44, `t-h2`
  24→34, `t-h3` 17→21 (globals.css). Never a new `text-[clamp(...)]`.
- Surfaces (globals.css): `.plate`, `.plate-lift`, `.plate-sm`,
  `.plate-well`, `.plate-edge` on navy; `.sheet` on light.
- Layout: the container (~1600 px at 1920); `split` for heading-left,
  content-right from lg; `PageHeader wide` for an interior header;
  `lib/fill-spans.ts` for card grids whose count varies.
- Marks: every mark in `<MarkTile>` (sm 36, md 44, lg 56), drawn in the
  language of `components/CraftMark.tsx` (1.5 stroke, round caps).

## Rules a fix may not break

- Front page pictures (hero scene, the four category cards) stay as they
  are unless the owner asks. The fleet header's generated picture and the
  sell page's four process pictures are the only other generated images.
- Machines are real photographs. Where none exists, no picture.
- Two light sections on the front page (answer block, written quote);
  everything else navy.
- Two header rhythms: catalogue pages (breadcrumb 16 under the header on a
  phone, 32 from sm; title 12 under it) and every other interior page
  (`py-10 sm:py-20` round `PageHeader`, title 20 under the breadcrumb).
- Text never under `text-paper/65` on navy, `text-ink-600` on light;
  `aria-hidden` decoration exempt. The content gate fails the build.
- Tap targets 44 px; one `<h1>`; no skipped heading level; an FAQ
  question is an `<h3>` inside its `<summary>`.
- A card is a title and one sentence; a step a title and one or two; a
  section a heading and at most a two-sentence lead.
- No arrows except the one forward action (and ↗ for external links), no
  tracked capitals, no middle-dot lists.
- A design-only commit carries `Page-Dates: skip`.
- `npm run verify` measures contrast, overflow and motion in a real
  browser on every template; nothing ships without it.

## Where things live

- Header and footer: `components/Header.tsx`, `components/Footer.tsx`.
- Interior header: `components/PageHeader.tsx`.
- Global styles and the type scale: `app/globals.css`.
- Front page sections: `app/[lang]/page.tsx` and the components it
  imports.
- Catalogue: `components/CatalogueExplorer.tsx`, `ModelCatalogue.tsx`,
  the model page `app/[lang]/modeller/[slug]/page.tsx`.
- Guides: `app/[lang]/vejledninger/[slug]/page.tsx` and its components.
