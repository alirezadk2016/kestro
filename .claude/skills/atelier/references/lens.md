# The ten lenses

Look through them in this order: the first ones are what a reader feels in
the first second, the last ones what they feel after a minute. For each,
what to look for, the threshold where one exists, and what inspect.mjs
measures.

## 1. Focal point and hierarchy

- One thing per screen is clearly first: the H1 on a header, the heading
  of a section, the primary button. If two things compete, one loses size,
  weight or colour.
- Step ratio between levels about 1.25 or more (t-display 52 / t-h1 44 /
  t-h2 34 / t-h3 21 at desktop). A label the size of body text is not a
  level.
- The eye's path: heading, lead, the content, the one action. An action
  that comes before its reason is out of order.

## 2. Grid and alignment

- Everything hangs on the container (about 1600 px at 1920) and its
  columns. Headings, leads and buttons in one column share a left edge to
  the pixel. *inspect: `edge` (1–6 px misses).*
- `split` puts the heading left and the rest right from lg. A one-column
  section at 1920 leaves half the screen empty. *inspect: `empty-half`.*
- Cards in a row share top edges, inner padding and baseline of their
  first line.

## 3. Spacing rhythm

- Section padding comes from a few values, the same on the same surface.
  *inspect: `rhythm`.*
- Proximity: a heading is nearer its own text than the block above it.
  *inspect: `tight`.*
- Between sibling cards one gap; inside a card one padding. Space grows
  with the level it separates (inside a card < between cards < between
  sections).

## 4. Typography

- One family (Plus Jakarta Sans), four steps (`t-display`, `t-h1`, `t-h2`,
  `t-h3`) plus body and small. More than about nine sizes on a page means
  ad hoc text. *inspect: `type-census`.*
- Headings balanced (`text-wrap: balance`), no last line of one short
  word. *inspect: `orphan`.*
- Body 15–17 px on a phone, never under 15 for running text; measure under
  about 85 characters. *inspect: `small-text`, `measure`.*
- Display leading tight (1.05–1.15), body 1.5–1.7. Weights: 600 for
  headings, 400–500 for text; no bold paragraphs.
- Numbers that change or line up are tabular.

## 5. Colour and contrast

- Navy dominant, white text, one blue accent (brand-300 on navy,
  brand-600 on light) used where it means "this is the point" or "act".
  An accent everywhere is no accent.
- Text floors: `text-paper/65` on navy, `text-ink-600` on light. Large
  type may be lighter only where it is decoration.
- Two light sections on the front page, on purpose; elsewhere a light
  band must earn its place by changing the reading mode (a form, a table).

## 6. Surfaces and depth

- `.plate` is the panel; `.plate-lift` clickable; `.sheet` on light. A
  bare `border-white/10 bg-white/[0.04]` box is a rectangle lit by
  nothing.
- Radii concentric: outer = inner + padding. More than about six radii on
  a page means hand-made corners. *inspect: `radius`.*
- Shadows for elevation, borders for structure. No border and shadow and
  glow on the same thing.

## 7. Imagery

- Real photographs only (the owner's rule), one treatment: the same
  corner, the same hairline outline, crops that keep the subject whole.
- Never upscaled past its pixels, never squashed. *inspect: `image`.*
- A picture must say what its alt says. No picture is better than a weak
  one; an empty frame is worse than either.

## 8. Components and states

- A button looks the same everywhere it means the same; primary once per
  screen; secondary quieter; text links without chrome.
- Lists of steps have a spine; lists of parallel things have plates.
- Hover, focus-visible, active, disabled designed for every control. A
  focus ring is part of the design, not the browser's afterthought.
- No card alone in a last row. *inspect: `lonely`.*

## 9. Responsive: phone and desktop

- Every idea exists at 390. Nothing that carries the argument is
  `hidden` on a phone.
- On the phone: one column, 16–20 px gutters, tap targets 44 px
  (*inspect: `tap`*), no horizontal scroll (*inspect: `overflow`*), the
  first screen shows the H1 and the reason to stay.
- On the desktop: no column stretched to 1600 px of text; no half screen
  empty; pictures large enough to be worth having.

## 10. Finish and luxury

- Nothing misaligned, nothing crowded, nothing repeated. Every element
  asks: would the page be worse without me?
- Chrome is a choice: an arrow only on the one forward action, ↗ only on
  an external link, sentence case, no tracked capitals, no middle-dot
  strings.
- Motion calm and purposeful, interruptible, and absent under
  `prefers-reduced-motion`.
- The second look rewards: hairlines aligned, icons optically centred,
  numbers tabular, the footer as finished as the header.
