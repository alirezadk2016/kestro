# SEO playbook — Kestro against Mak

The method lives in the **Mak** skill (`.claude/skills/mak/`, the owner calls
it مک). It holds the rules, the recipes, the sheet formats and the scripts.
The owner is teaching it lesson by lesson from an SEO course; see
`.claude/skills/mak/references/lessons.md` for which lessons are in.

This file is the other half: where kestro.dk stands against those rules. It
records what passes, what is pending, and what waits on the owner. Update it
in every change that applies Mak or adds a lesson.

## The owner's laptop searches — 21 October 2026

The owner sent 21 searches about buying, selling and repairing laptops. Each
was put into Danish search language and given to the page its intent belongs
to (rule 1); no page was created. The table is in `docs/seo-keyword-map.md`.

- The laptop category's lead now says "brugte bærbare til virksomheden" and
  addresses the reader as "I"; the category links to `/flaadeloesninger` as
  "Køb bærbare i større antal", and that question is now a heading in the
  fleet FAQ, answered "Ja – bærbare, stationære og skærme".
- The laptop category's two upgrade links had the same anchor; the workshop
  one now says what it is.
- Not targeted: school and student laptops (private buyers), gaming laptops
  (folded into `/produkter`), "best price" (price comparison; Kestro has no
  selling prices). Schools as institutions are the owner's call.

## Search Console read — 21 October 2026

The first reading under rule 14, through the Windsor.ai connector
(`searchconsole`, property `sc-domain:kestro.dk`). It is read-only: it gives
performance and sitemap data, not Page Indexing, URL Inspection or Core Web
Vitals. Raw figures stay outside this public repository (rule 14: share it
with nobody); this records what they led to.

What holds:

- **Property:** Domain, as the method asks. **Sitemap:**
  `https://www.kestro.dk/sitemap.xml`, every URL in it submitted, no errors
  or warnings, re-read by Google on 19 October.
- **Old addresses:** Google still shows some of the English pages on their
  old Danish-slug addresses (`/en/produkter/...`, `/en/knowledge/<danish>`,
  `/en/modeller/...`). Every one of them answers with a single 301 to a live
  200 page; none 404s. Nothing to change; Google folds them as it recrawls.
- **Canonical host:** www, which is the host the sitemap was submitted on.

What it showed, and what was done (rules 1, 2, 5, 9):

- **Wrong page for the general term.** "Computer til erhverv", "pc til
  erhverv", "køb pc til erhverv" and "arbejdscomputer" land on `/modeller`.
  None names a model, so the general category owns them. `/produkter`'s
  description now says "computere til erhverv", and `/modeller` links to
  `/produkter` with that anchor.
- **The Danish laptop and monitor categories had no impressions at all**
  in the period, while Danish laptop searches reached `/produkter` and the
  old English laptop address. The laptop category has the most internal
  links in of any category (20 pages), and its canonical, hreflang, sitemap
  entry and status are correct, so this reads as an indexing question, not a
  content one. Only URL Inspection can answer it. The category's title now
  carries "til erhverv" and its description addresses the business with "I"
  instead of "du".
- **Lenovo in the title.** Searches use the brand ("brugt lenovo x1
  carbon"); the Dell and HP model titles already carried theirs. All seven
  Lenovo model titles now do, in both languages, each measured under 580 px.
- **Keyword map:** 17 rows from Search Console, each on the page its intent
  belongs to. Volume stays `unknown`: impressions are this site's, not the
  market's.
- **Not acted on:** zero clicks at positions 5–10 on pages with a handful of
  impressions. At this volume that is not a CTR signal, and rewriting a
  snippet on it would be guessing. A query that is plainly another trade
  (industrial shredders on the desktop category) is left alone.

Open, for the owner:

- **URL Inspection** on `/produkter/baerbare-computere` and
  `/produkter/skaerme`: is the page indexed, and which canonical did Google
  choose? Then request indexing for both.
- **Indexing → Pages:** the exclusion reasons and the URLs under each. The
  connector cannot read them.
- **Workstations.** Workstation searches land on `/modeller`. A category is
  only right if Kestro sources workstations (rule 2); the owner decides.
- **Bing Webmaster Tools:** import the property from Search Console.
  (Done 18 December 2026, by hand: see the entry of that day.)

Next reading: weekly while the site is this young; compare completed
windows, not a partial week against a full one.

## Language review — 11 November 2026

Every visible string on all 156 pages (text, titles, descriptions, alt,
aria-labels, placeholders, folded FAQs) read as one corpus per language:
hunspell, rules for Danish compounds, number and unit style, quotes,
pronoun case, r-errors, startkomma, address (du/I), and for English the
UK spelling, Danish calques and article use; then the front pages and the
most-seen guide read in full. The Danish was clean on grammar: no r-errors,
startkomma used throughout, numbers and units in Danish style. What was
wrong:

- **Spelling and compounds.** "Se trinene" (trinnene); `14" skærmen`
  (14"-skærmen); "USB-C dock", "SATA SSD", "M.2 SSD-modul", "PC
  DRAM-udbud" and half-hyphenated "DDR4 SO-DIMM-sokkel" in running text;
  "et NVMe SSD" where the site otherwise says "en SSD". Spec tables keep
  the trade's "512 GB NVMe SSD".
- **One form each.** "per" and "pr." were mixed 38 to 25; Danish now says
  "pr." throughout. "f.eks." and "bl.a." became "fx" and "blandt andet",
  as elsewhere on the site; "vs" became "vs.", including the comparison
  guide's title (still 495 px).
- **Address.** Shared templates spoke to "I" on pages written to "du":
  the FAQ prompt ("Står jeres spørgsmål ikke her?"), the repair call to
  action and the guides' closing heading, which on the RAM guide also
  repeated its own paragraph. They are now neutral.
- **Meaning.** The front page's definition read as if the companies were
  tested ("udstyr fra virksomheder, som er testet"); it is two sentences.
  "Nordisk klar" is the service's own name, "Nordisk tilpasning".
- **English calques.** "also called renovated", "go after the
  specifications", "every key is pressed through", "in preparation" for
  "under etablering", "need making", "within" for "inden for", "when it
  pays", "Is your question not here?"; plus one spaced en dash, "percent",
  "timeframe" and "ten" against "10" on the same page.
- **"Konkret".** The Danish used it 79 times, mostly as filler ("den
  konkrete maskine", "en konkret pris"). Now twelve: the terms of sale,
  which stay as written, and the places where it carries the point ("hvad
  der konkret blev gjort"). The rest became the definite form, "den
  enkelte", "præcis" or nothing. Two descriptions fell under 145
  characters with the shorter words; /ydelser/nordisk-tilpasning was
  lengthened, and /priser keeps "konkret" because every 145-character
  alternative ran past 920 px.
- **"Actual", "exact", "specific".** The English carried the same habit,
  as translations of "konkret": 60 "actual(ly)", 34 "exact", 29
  "specific". The places that mirrored the Danish fillers follow the
  Danish ("the configuration", "the individual machine", "an order").
  Where the word makes a contrast, it stays: the battery's actual capacity
  against its design capacity, what was actually done to a machine, the
  exact model number to look up.

## Site review and score — 11 November 2026

A crawl of all 156 sitemap pages, mobile Lighthouse on twelve templates,
`mak run`, `npm audit`, and a read of every category page's opening text.

- **Technical SEO holds.** 212 internal link targets, none broken and none
  redirecting; no duplicate titles or descriptions; every canonical points
  at itself and every hreflang pair links back; sitemap read with no
  errors. Lighthouse SEO and accessibility 100 on all twelve templates,
  performance 91–99.
- **Structured data.** Model pages put `seller` on a Product, where
  schema.org does not define it; removed. The Product still carries no
  offers, by decision, so Search Console will keep listing those items as
  invalid product snippets. That costs a rich result and nothing else.
- **Snippets.** The five Danish descriptions under 145 characters already
  measure 900–920 px; they are short because the words are wide, and
  stay.
- **Category openings.** Each category page has a generated line under
  the H1 and an intro under that. On /produkter/baerbare-computere the two
  said the same thing twice (office, home, startup, budget, keyboard); the
  intro now carries only the lead into the use cases. /produkter/skaerme
  claimed a monitor "som regel" outlives its computer and that this is
  where a company saves most, and /produkter/smartphones that company phones
  are "ofte" replaced before they wear out; neither has a source, and both
  are gone.
- **`npm audit`.** A new advisory for `minimatch` below 11.0.1
  (GHSA-g3hv-75wg-m249) reached the linter through
  `@typescript-eslint/typescript-estree`, whose newest release still asks
  for 10. Overridden to 11 for that package only; audit back at zero.

## Search Console — week to 7 November 2026

Rule 14, read through Windsor for `sc-domain:kestro.dk`, 1–7 November
against 25–31 October. No figure is recorded here; what the data led to is.

- **More of everything, from a small base.** Impressions, clicks and
  Denmark's impressions grew; Denmark's share held. Clicks are still too few
  to read CTR.
- **Desktops are found in Danish.** `/produkter/stationaere-computere`
  drew its first Danish searches, in the singular ("brugt stationær
  computer", "brugt stationær pc"), on pages three to five. It is the
  primary keyword's intent, so no new page (rule 1); the singular is in the
  map as a secondary. The intro said a refurbished desktop is "ofte den mest
  økonomiske løsning", which no source carries. The generated opening line
  names the page and its series and the brands section says the machines
  are sourced per order, so the intro now says only what nothing else on the
  page does: each machine's condition is written into the quote.
- **The RAM guide's wording.** The visible queries for
  `/vejledninger/hvorfor-er-ram-blevet-dyrere` say "så dyrt", not
  "dyrere". The variant is in the map; title and H1 keep the primary until
  the variant holds for more than one week.
- **Holding.** The T480 model page and the English HDD/SSD guide sit around
  position nine. The HDD/SSD title changed on 29 October, too recently to
  judge its click-through.
- **Old URLs.** Mixed-language addresses from before the English routes
  (`/en/produkter/…`, `/en/repairs/batteriskift`,
  `/en/knowledge/slet-data-foer-du-saelger`) still collect impressions.
  Each answers 301 to its English route; nothing to change.
- **Sitemap and indexing.** Sitemap read by Google on 5 November, 156 URLs,
  no errors. `/produkter/baerbare-computere` and `/produkter/skaerme` still
  show no Danish impressions; URL Inspection for both is with the owner.

## Site review — 5 November 2026

Screenshots of 27 templates at 390, 1440 and 1920 px, a text-overlap scan at
ten widths, hunspell over the visible text of all 156 pages, and a console
crawl. What it found and what changed:

- **Footer, 1280–1500 px.** "Modeller og specifikationer" ran into "Maskinen
  indeni": two equal 153 px columns for a 181 px label with nowrap. The
  products group's columns now size to their labels.
- **/om-os.** The quote rendered “…” in Danish (an `&ldquo;` in the markup,
  outside any string the gate read); it now follows the language, and the
  content gate fails on the entity. "Hvorfor virksomheder vælger Kestro"
  claimed customers a business that is not trading yet does not have; it is
  "Sådan arbejder Kestro".
- **Polish.** Model pages' sibling chips rounded like every other chip; the
  sources fold on /priser has the site's chevron.
- **Spelling.** No real errors in either language; every unknown word was a
  product name, a technical compound or a proper name.
- **Rule 9.** `/vejledninger/hdd-eller-ssd` and
  `/vejledninger/tjek-batterikapacitet` had three content links in each; the
  RAM-upgrade guide and /kvalitet now link them with new anchors.
- **Dates.** `lib/page-dates.json` had not been regenerated since 22
  October, so pages changed by the claims, H1 and FAQ commits of 24–28
  October still showed older dates. Regenerated from the full history. A
  shallow clone stamps every route as published 14 October, so the history
  was fetched with `--unshallow` first. Four pushed commits that changed no
  words on the page went into `page-dates-skip.txt` (meta descriptions, a
  comma, validation messages, commas and alt text).
- **Early signal.** The English comparison guide already appears near page
  one for "thinkpad vs elitebook vs latitude".
- **Second round, same day.** Model pages for monitors and docks showed the
  laptop lists (memory, keyboard, battery); each kind now has its own. The
  price box no longer explains budget figures that are not on the page, and
  on the sixteen model pages without photographs it fills the header's empty
  right column, as the intro now does on /produkter/tablets.
  /tilbud-eksempel shows the document and its explanation side by side.
  A contrast scan of all 156 pages at 390 and 1440 px found one label under
  4.5:1 ("Videre herfra" on /tilbud-eksempel, 2.23:1), now fixed. Mobile
  Lighthouse on six templates: performance 94–97, accessibility, best
  practices and SEO 100.
- **Third round, 8 November.** A scan of all 156 pages at 390, 375, 360 and
  320 px for link chips whose label breaks onto two lines inside the pill.
  Twenty-one anchors were shortened to fit 360, each still unlike the other
  anchors to the same page (rule 9); "ThinkPad vs EliteBook vs Latitude"
  is now one of the comparison guide's anchors, from the used-laptop
  checklist. Below 360 the chip gives up some padding and a pixel of type.
  Two headings claimed a history a business that is not trading yet does
  not have: the guides' FAQ was "Spørgsmål, vi får om det her" and model
  pages said "Derfor peger vi ofte på denne model"; both now drop the claim.

## Search Console — week to 31 October 2026

Rule 14, read through Windsor for `sc-domain:kestro.dk`, 25–31 October
against 18–24 October. No figure is recorded here; what the data led to is.

- **Denmark moved up.** Danish impressions grew and their average position
  improved; total impressions grew too. Clicks stay in
  single figures, so no conclusion is drawn from CTR.
- **The T480 model page is found.** `/modeller/lenovo-thinkpad-t480` drew
  its first Danish searches ("lenovo t480", "lenovo thinkpad t480",
  "thinkpad t480") at positions 10–15, with clicks. Its title keeps
  "Lenovo", which those searches use. Rule 9: the ThinkPad, EliteBook and
  Latitude guide, which discusses the T480 throughout, now links to it.
- **Rule 5, `/en/knowledge/hdd-or-ssd`.** The most-shown page again, now
  near page one, without clicks, across dozens of "how to know if I have an
  SSD or HDD" searches. Most put SSD first and ask how to tell, so the
  title became "SSD or HDD? How to tell which drive you have" (53
  characters, 490 px) and the description leads with "SSD or HDD?". The
  H1 and the URL are unchanged.
- **`/en/knowledge/check-memory-usage` dropped out** from 25 October. The
  page answers 200, is its own canonical and carries the da/en hreflang
  pair; no commit touched its English text that week. The Danish
  `/vejledninger/tjek-ram-forbrug` kept its impressions. An indexing
  question for URL Inspection, not a rewrite.
- **Old addresses still shown:** `/en/knowledge/slet-data-foer-du-saelger`,
  `/en/produkter/*` (including the retired `gaming`) and other hybrid
  `/en/` paths. Each answers one 301 to a live page. Nothing to do.
- **Still no impressions** for `/produkter/baerbare-computere` and
  `/produkter/skaerme`. The new English TCO guide was already shown.
- **Sitemap:** 156 submitted, no errors or warnings, read by Google on 31
  October.
- **No query landed on two URLs** apart from the brand name.

## English descriptions — 29 October 2026

Rule 5 on the English side, which the 28 October run left for later.

| Measure                                     | Before | After   |
| ------------------------------------------- | ------ | ------- |
| Descriptions at 145–160 characters, ≤920 px | 104    | 135/156 |
| English descriptions on target              | 32     | 62/78   |
| Pages with a warning                        | 75     | 47      |
| FAIL                                        | 0      | 0       |

- **Method.** Each English description was redrafted from the reviewed
  Danish one for the same page and measured with mak's metrics. English
  sets wider (about 6.3 px a character at the limit), so commas replace
  dashes and short words replace long ones.
- **Five said more than the Danish:** desktops "function-tested",
  smartphones "tested, reset and ready", a monitor size range and hub,
  monitors and mice on docking, and digital signage on mini PCs. They now
  say what the Danish says.
- **Left, width-bound:** 16 English and 5 Danish descriptions, mostly
  model pages and pages with Windows 11 or USB-C in the text. The
  Danish repair guide keeps "computer", its keyword, rather than gain a
  character.
- **Titles at 61–63 characters** (`/produkter/baerbare-computere` and five
  model pages) stay: all are under 580 px with the keyword in full, and
  shortening them would drop "Lenovo".

## Three new guides — 28 October 2026

The owner approved building the guide topics the map proposed. Three of the
five were built; two were not, on purpose.

| Guide                                       | Primary keyword                             | Covered | In-links |
| ------------------------------------------- | ------------------------------------------- | ------- | -------- |
| `/vejledninger/thinkpad-elitebook-latitude` | thinkpad vs elitebook vs latitude           | 17 / 17 | 10       |
| `/vejledninger/standardiser-firmacomputere` | standardisering af computere i virksomheden | 16 / 16 | 8        |
| `/vejledninger/tco-paa-firmacomputere`      | tco på firmacomputere                       | 15 / 15 | 9        |

- **Rule 5.** Titles 52–58 characters and descriptions 145–148, all within
  580 and 920 px, in both languages. The comparison's H1 uses the natural
  form ("ThinkPad, EliteBook eller Latitude: hvad er forskellen?"); "vs"
  stays in the title.
- **Rule 8.** The map's draft slug `vaelg-erhvervsbaerbar` was never
  published, so the comparison took `thinkpad-elitebook-latitude`, with
  the keyword in the path.
- **Never invented.** The comparison's facts come from `lib/models.ts` and
  the PSREF and Dell entries in `lib/sources.ts`. TCO gives the calculation
  and a checklist, not one figure; the dates and requirements it uses are
  cited from the registry.
- **Rule 9.** In from the laptop, desktop and docking categories,
  `/flaadeloesninger` and four guides, each with its own anchor.
- **Rule 3.** "ens computere til alle medarbejdere" moved to
  `/flaadeloesninger`: it is a buying search, and the guide explains it.
- **Not built.** Leasing or buying: Kestro does not lease, and the
  financial claims would need sources the registry does not have; TCO
  compares leasing neutrally instead. IT for small businesses: the results
  page probably wants IT-support providers, and the page would compete with
  `/produkter`. Both wait on a Danish results page.

## `mak run` — 28 October 2026

Run on a fresh build of the branch, then again after the fixes.

| Measure                                           | Before   | After                 |
| ------------------------------------------------- | -------- | --------------------- |
| Descriptions at 145–160 characters (all ≤ 920 px) | 80 / 150 | 98 / 150              |
| Danish descriptions under 145                     | 24       | 6, all bound by width |
| H1s carrying the primary keyword                  | 80       | 83                    |
| Pages with a warning                              | 88       | 73                    |
| Topic pages missing graph nodes                   | 18       | 7                     |
| FAIL, orphans, rule 9                             | 0        | 0                     |

- **Rule 5.** 21 Danish descriptions redrafted from their own pages and
  measured. The six left short are width-bound (model numbers and
  capitals): X1 Carbon, ZBook, WD19, USB-C Dock G5, repair-or-replace,
  Windows 11.
- **H1s.** `/modeller` names the series it lists, `/kvalitet` names
  warranty, and the WD19 takes Dell's own name, "Dell Dock WD19". The front
  page, `/flaadeloesninger` and `/kontakt` are left on purpose (design,
  and "aarhus" waits on an address); two guides already use the natural
  form of their keyword.
- **Rule 12.** New FAQ answers on battery, RAM/SSD, screen, keyboard,
  troubleshooting and PC-building repairs, and buying details on five
  category FAQs, all general facts or the pages' own. Seven graph terms
  were widened where the page already said it in other words.
- **Still questions for the owner:** warranty on a new battery; prices on
  tablets and phones; recycling claims on five categories; data erasure
  when preparing a bought machine; tablets for tills and booking.
- **Rule 3 (unchanged):** 20 informational keywords sit on commercial
  pages; each waits on a Danish results page, which cannot be read here.
- **New guide topics in the map** (model comparison, standardising,
  small-business IT, leasing or buying, TCO): each needs the owner's yes
  before a route is made.

## Search Console — week to 24 October 2026

Rule 14, read through Windsor for `sc-domain:kestro.dk`, 18–24 October
against 11–17 October. No figure is recorded here; what the data led to is.

- **Visibility grew, mostly abroad.** The English practical guides (drive
  type, RAM usage, slow computer, upgrade limits) took most of the new
  impressions, largely outside Denmark. Danish impressions grew too, and
  their average position improved. No query has impressions in the
  hundreds, so no title or description was rewritten for CTR (rule 5).
- **Rule 9.** The drive-type guide (`/vejledninger/hdd-eller-ssd`,
  `/en/knowledge/hdd-or-ssd`) was the most-shown page, at positions 8–20,
  with two content links in against a site median of seven. The upgrade-
  limits guide, which explains M.2, SATA and NVMe and itself sits near page
  one, now links it as "Er disken HDD eller SSD?".
- **Old addresses.** `/en/produkter/*`, `/en/vejledninger/*`, `/en/ydelser/*`
  and `/en/kvalitet` still collect impressions; each answers one 301 to its
  English page with a 200. Nothing to do.
- **No impressions yet** for `/produkter/baerbare-computere` and
  `/produkter/skaerme`, though both are in the sitemap and linked from 20 and
  11 pages. An indexing question for URL Inspection, not a rewrite.
- **Sitemap:** 150 submitted, no errors or warnings, read by Google on 25
  October.
- **Waiting on the owner:** URL Inspection and "Request indexing" for the two
  category pages above; the workstation category decision (workstation
  searches keep landing on `/modeller` and the desktop category).

## Copy Review — 24 October 2026

A sentence-level read of every Danish page against CLAUDE.md's writing
rules, with the English mirrors changed alongside.

- **Claims out.** "Populære modeller" was a demand claim in the menu, the
  footer, two service pages and the site search; the anchor is now
  "Modeller og specifikationer" (rule 9: a descriptive anchor, and a new
  variant to `/modeller`). Invented figures went: a 60 % battery "three months
  later" on `/kvalitet` and `/tilbud-eksempel`, a U2419H "on thousands of
  desks", an unlabelled 70 % threshold in the used-laptop checklist (now the
  site's own rule of thumb from `lib/battery-bands.ts`, said to be ours).
  Stock and price promises on the U2419H, E243, ThinkVision and G5 dock
  pages, and "most common", "almost every", "most overlooked" statistics
  across the guides and "inside the machine", were softened or removed.
- **Metadata re-measured** after grammar fixes changed five descriptions
  (two guides, the RAM-upgrade guide, `/priser`, the U2419H): all 145–160
  characters and at most 920 px with `measure.mjs`. No title or URL moved.
- **Anchor.** The Windows 11 guide's link to the laptop category reads
  "Bærbare til Windows 11" instead of "Maskiner, der kommer med over".
- **Grammar.** "Din bærbare", "den gamle bærbare" (definite after a
  determiner), the comma before a subordinate clause, English words in
  Danish copy ("tower", "laptop-model", "runtime-tests", "en laptops").

## Needs-Led Targeting — 16 October 2026

- The owner prioritised selection, budget, company use, startup equipment,
  old-laptop upgrades and Danish/Norwegian keyboards over model names.
  `docs/seo-needs-research.md` records public competitor observations and
  their limits. No competitor traffic, volume or ranking figures are claimed.
- Laptop titles, lead and use-case order now start with buying requirements.
  Model URLs and specifications remain available as supporting references.
- The existing buying checklist now explains task selection and total budget.
  Its original publication date is retained separately from its update date.
- Physical keyboard preparation and hardware upgrades have distinct copy;
  software updates are not presented as RAM or SSD upgrades.
- The keyword map contains 201 rows. Ten needs-led variants are secondary
  targets; startup equipment and laptop choice use existing pages. No new
  price-band, city or thin keyword pages have been created.
- Existing external budget references remain unchanged. No lowest-price,
  availability, warranty, performance or registration claim has been added.

## Search Visibility Fixes — 16 October 2026

- Search Console is connected for the Kestro domain property. The current
  connector supplies performance and sitemap data, not the six Page Indexing
  exclusion reasons or URL Inspection. Do not claim these unknown exclusions
  are fixed. Raw account data stays outside the public repository.
- Existing product pages now answer category-specific buying questions and
  link configuration, quality, software and total-cost decisions to relevant
  pages. No new thin guides, city pages, URLs or speculative stock offers.
- T14 Gen 2 Intel and X1 Carbon Gen 7 buying answers cite Lenovo PSREF.
  Soldered memory, RAM slots and the Iris Xe dual-channel requirement are
  explicitly generation-specific. Windows compatibility and licensing must be
  checked for the actual configuration, not promised from a model name.
- The models hub no longer claims customer demand. The About quote describes
  the project's purpose rather than invented enquiry history.
- A CC0 T14 Gen 2 Intel reference photograph is credited and compressed to
  WebP. T480 photographs remain unchanged. Sixteen model pages still need
  suitable authentic photographs; do not substitute the wrong generation.
- The RAM guide now links directly to the T14 and X1 Carbon checks. The
  keyword map distinguishes existing guides from unapproved proposals.
- Canonicals, hreflang, sitemap membership, redirects, homepage artwork and
  the Danish/English route structure are unchanged.
- Model-hub descriptions were measured at 146/147 characters and 905/917 px
  in Danish/English. The content-date generator normalises Windows paths so
  shared components and per-file presentation exclusions work on both hosts.
  Related-link edits do not refresh every guide's visible date.
- Next review: compare equivalent completed Search Console windows for
  non-brand queries and relevant landing pages. Do not confuse anonymised
  queries with zero clicks, impressions with market volume, or indexing with
  first-page ranking. No ranking, traffic or rich-result guarantee is made.

## Pre-launch Audit Fixes — 14 October 2026

- The owner has explicitly requested indicative pricing during the preparation phase. `/priser` now shows four dated external retail examples, with configurations, VAT context, fees and sources. These are budget references, not Kestro offers or stock claims. No `Product.offers` markup is created.
- A shared Danish/English notice identifies the project as not yet a registered business and makes enquiries non-binding. The terms URL now renders preparation-phase information instead of the retained commercial draft. No CVR, legal identity, address or trading registration has been invented.
- Model references no longer mix Latitude 5410 with 5420 or OptiPlex 5060 with 5070. Dell's documented RAM maximum, CPU generations and optional HDMI are reflected in model tables, chips and generated answers.
- The Windows 10 article distinguishes general 22H2 support from ESU and LTSC servicing. Existing URLs, canonicals, hreflang and sitemap membership stay unchanged.
- Changed pricing, terms and Dell descriptions were measured in both languages: 145–148 characters and 883–911 px, within the 920 px limit. Titles and keyword ownership were preserved.
- Technical fixes cover consent withdrawal, non-JavaScript form safety, menu resize cleanup, a keyboard-accessible T480 gallery and explicit desktop 3D activation. The homepage hero and its four bitmap assets were unchanged. The repair viewer described here was replaced on 27 October by a four-stage photographic illustration with native controls on desktop and mobile; see [the current repair brief](../design/art-direction/repair-workbench.md).
- `npm audit --omit=dev` reports zero findings after compatible patches. Nine development-tool dependency findings remain; no forced Tailwind major upgrade or unverified override is used to hide them.
- Not resolved by wording: the real data controller's identity/contact details, processor agreements and legal review before trading; authentic photos for 17 model pages; actual customer evidence; stock, margins, repair handover and service policies. Catalogue comparison/filtering, broader visual simplification and new articles remain separate design/content work, not claims of defects already fixed.

| Lesson | In Mak                                                               | Checked here           |
| ------ | -------------------------------------------------------------------- | ---------------------- |
| 2-1    | Rules 6–7, the order of work                                         | 14 October 2026        |
| 2-2    | Rules 1–5; URL, snippet preview and harvest sources added 14 October | 13 and 14 October 2026 |
| 2-3    | Rules 8–10, heading roles in 5                                       | 14 October 2026        |
| 2-4    | Rules 11–14                                                          | 14 October 2026        |
| —      | Beyond the course (`references/beyond-course.md`)                    | 14 October 2026        |

---

## Status

**Structure today:**

| Tree     | Where                            |
| -------- | -------------------------------- |
| Products | `/produkter/*` and `/modeller/*` |
| Services | `/ydelser/*`                     |
| Repairs  | `/reparation/*`                  |
| Blog     | `/vejledninger/*`                |

### Rules 1–5, checked 13 October 2026

- **Rule 4, child keywords: no breaches.** No category or hub page carries a
  keyword that has its own child page. The ThinkPad, EliteBook and Latitude
  keywords on `/modeller` are generic. Every model keyword sits on its own
  model page.
- **Rule 3, informational keywords on commercial pages: to check.** These
  keywords are secondary on a service or category page, and their intent is
  probably "how do I", not "do it for me":

  | Keyword                         | Page it sits on                             |
  | ------------------------------- | ------------------------------------------- |
  | `bærbar larmer`                 | `/reparation/rens-og-koeling`               |
  | `bærbar bliver varm`            | `/reparation/rens-og-koeling`               |
  | `computer går ned`              | `/reparation/fejlfinding`                   |
  | `overføre filer til ny pc`      | `/reparation/ny-opsaetning-og-dataflytning` |
  | `tjek batteri bærbar`           | `/reparation/batteriskift`                  |
  | `skifte ssd i bærbar`           | `/reparation/ram-og-ssd-opgradering`        |
  | `dobbeltskærm opsætning kontor` | `/produkter/skaerme`                        |
  | `usb-c dock til flere skærme`   | `/produkter/dockingstationer`               |

  For each one, read Danish page one:
  - Mostly guides and forums → it moves to a `/vejledninger` article (new or
    existing).
  - Mostly workshops and shops → it stays where it is.

  `google.com` is blocked from this environment, so the check needs the
  owner's screenshots or Search Console data. The `WebSearch` tool returns US
  results and does not count.

- **Rule 3, a repair business has more than one tree: candidate.** A
  `/vejledninger` cluster for error codes and warning lights, such as
  "Lenovo fejlkode" or "Dell blinkende lys". Build it only after a
  results-page check, and only with answers Kestro can stand behind.
- **Rule 2, categories cut by search facets: candidates.**
  - Brand: brugt Lenovo / Dell / HP.
  - Use: bærbar til kontor, workstation til CAD.
  - Feature: bærbar med dansk tastatur.

  Each one gets a page only when page one shows category pages for it and
  Kestro has a real answer to give. No page is made just because a keyword
  exists.

- **Rule 5, one sheet with every page: done.**
  [`docs/seo-pillar-cluster.csv`](seo-pillar-cluster.csv) is Kestro's version
  of the course sheet (`.claude/skills/mak/references/sheets.md`).
  - Columns: tree, levels 1–3, URL, "exists" (ja/nej), primary keyword, SEO
    title, characters and pixels, meta description, characters and pixels,
    H1.
  - Proposed pages are rows marked `nej`: the guides not yet written. The
    brand level and the error-code tree are candidates above, and they get
    rows when they enter the keyword map.
  - Rebuild it with `.claude/skills/mak/scripts/pillar.py`.
  - The OptiPlex 5060 sits under both stationære and mini-pc'er, because a
    product may sit in more than one category.
- **Rule 5, lengths: titles fit, descriptions are short.**
  - Titles: 136 pages, every one within 580 px and unique. 91 are 50–60
    characters, 31 are 61–64 characters (still within 580 px), and 14 short
    ones (legal pages, contact) are under 50.
  - Descriptions: every one within 920 px and unique. The median is 139
    characters, though, and only 6 reach 150. The next pass lengthens them to
    145–158 characters, with the related keywords and a call to action.
- **Rule 5, H1: to check.** The H1 column is filled in. Many H1s are the bare
  category name ("Batteriskift"), not the primary keyword ("batteriskift
  bærbar"). Change this once the course's H1 lesson is in.
- **Audit numbers (`audit.mjs`, 13 October 2026, 136 pages):**
  - **Titles:** all within 580 px and unique; 91 are 50–60 characters.
  - **Descriptions:** all within 920 px and unique; only 23 are 145–160
    characters.
  - **H1:** exactly one on every page.
  - **Primary keyword:** in the title on 68 of 77 pages that have one, in the
    H1 on 5.
- **Rule 4, `check-map.py`:** 0 failures, no parent holding a child's
  keyword, and 19 informational keywords on non-blog pages waiting for
  Danish page-one evidence.

### Rules 6–7, checked 14 October 2026

- **Rule 6, seeds and pool: half done.**
  - The seeds are written: about fifty Danish phrases across six pillars, in
    `.claude/skills/mak/references/sheets.md`.
  - The pool does not exist, because there are no Danish volumes.
  - **Waits on the owner:** one Google Keyword Planner export per seed, or a
    Search Console export.
  - The site's structure was built before the pool, the reverse of the
    course's order. When the pool arrives, re-check every category and
    proposed page against it.
- **Rule 7, pillars:** five of the jobs people come for have a tree.

  | Job          | Tree                            |
  | ------------ | ------------------------------- |
  | Buy          | `/produkter`, `/modeller`       |
  | Have it done | `/ydelser`, `/flaadeloesninger` |
  | Repair       | `/reparation`                   |
  | Sell         | `/saelg-til-os`                 |
  | Learn        | `/vejledninger`                 |

  Candidates from the course's repair example: error codes, and manuals or
  drivers. Not candidates: training and a parts shop, which Kestro does not
  sell.

- **Rule 7, the six steps:**

  | Step                       | Status                                                                                                  |
  | -------------------------- | ------------------------------------------------------------------------------------------------------- |
  | 1. User needs              | Done: B2B buyers, sellers, and repair customers including private ones.                                 |
  | 2. Keyword research        | Partial: the map exists, without volumes.                                                               |
  | 3. Hierarchy               | Done: the pillar sheet.                                                                                 |
  | 4. Alignment with products | Done: no category without the things it names. Tablets and phones have no model pages, which is honest. |
  | 5. Competitors             | Started (see below).                                                                                    |
  | 6. Review                  | Running: `mak audit` and this file.                                                                     |

  On step 5, Danish refurbished sellers seen in search results put brand
  pages high in their structure: "Refurbished Lenovo ThinkPad", "Lenovo
  ThinkPad bærbar PC", refurbished Lenovo and HP collections. That supports
  the brand-level candidate under rule 2. A full competitor keyword analysis
  needs a keyword tool or the owner's input.

### Rule 5 additions, checked 14 October 2026

The rest of lesson 2-2's slides open the on-page session: what a searcher
sees (title, URL, description), the tag checks an SEO extension makes, and
the URL as a column in the homework sheet. `audit.mjs` now makes the
extension's checks. Results on 136 pages:

| Check                                                     | Result                                             |
| --------------------------------------------------------- | -------------------------------------------------- |
| Canonical is the page's own path                          | 136 / 136                                          |
| `<meta charset>` in the first 1024 bytes                  | 136 / 136                                          |
| No heading level skipped                                  | 136 / 136 (median seven H2s a page)                |
| Title over 65 characters (the extension's warning)        | 0                                                  |
| Description over 170 characters (the extension's warning) | 0                                                  |
| URL is lowercase ASCII words joined by hyphens            | 136 / 136; longest 50 characters, deepest 3 levels |
| Slug carries the whole primary keyword                    | 4 of 77; partly 58; none 15                        |

- **The slug numbers are information, not faults.** Most "partly" rows are
  model and category pages whose slug drops "brugt" (`/modeller/lenovo-thinkpad-t480`
  for "brugt thinkpad t480"), which is right. The 15 with none are hubs
  (`/`, `/produkter`, `/modeller`, `/kontakt`) and pages whose primary is a
  phrase people type rather than the page's name (`/reparation/fejlfinding`
  for "computer starter ikke"). Danish URLs do not move, so nothing changes;
  the URL lesson in session 3 applies to new routes.
- **The pillar sheet already has a URL column,** so the homework's third tab
  (title, description, URL, H1) is complete per row.
- **Title packing is in use:** category titles carry the type and the
  brands, model titles the model and what the page settles. The benefit
  after the colon is always one the page states.
- **Waits on the owner:**
  - The second audio cut of 2-2 (`2-2_2`): a transcript, or allowing
    `huggingface.co`, `cdn-lfs.huggingface.co` and `*.hf.co` so it can be
    transcribed here.
  - Autocomplete harvests from google.dk, YouTube, DBA and PriceRunner,
    which need a Danish browser.

### Rule 2 corrected, checked 14 October 2026

The owner's clean transcript of the second audio cut of 2-2 corrected one
point. The watch shop's "gifts" category is a parent name over birthday
and Valentine's, an example of grouping well, not of cutting too thin.
Rule 2 now also says how categories are built: group the pool's keywords
and give each group a parent name ("by brand", "by style", "gifts"). A
search that names no first choice gets a general category beside them.

- **General category: in place.** `/produkter` takes the searches that name
  no type ("brugt it-udstyr", "brugte computere").
- **Parents: one way of cutting today.** Every type in the pillar sheet has
  a single parent, "Efter model". The course would cut more ways:
  - "Efter mærke": Lenovo, Dell, HP;
  - "Efter brug": kontor, CAD;
  - "Efter funktion": dansk tastatur.

  Each stays a candidate until three things hold: page one shows category
  pages for it, Kestro sources enough of those machines to fill it, and the
  page has a real answer. The keyword pool decides which parents exist, so
  this waits on the Keyword Planner exports (rule 6).

- **Not possible: a price band.** Kestro has no prices of its own. The
  examples on `/priser` are external retail references.
- **One product in several categories: already true** where the facts allow
  it. The OptiPlex 5060 sits under both stationære and mini-pc'er.

### Rules 8–14, checked 14 October 2026

`mak run` (`.claude/skills/mak/scripts/run.mjs`) now runs every check below
in one go.

- **Rule 8, URLs: passes.** 136 of 136 are lowercase ASCII with hyphens; no
  slug over five words; no year in a path; nothing nested under a parent
  (each type has its own prefix, and model pages are not under their
  category); longest path 50 characters. A URL with `?utm_…` keeps the
  clean canonical. Danish URLs stay as they are.
- **Rule 5, headings: passes.** One H1 on every page, no level skipped,
  median seven H2s a page.
- **Rule 9, internal links:** `docs/seo-internal-links.csv`.
  - Menu: 9 links; footer: 18 (Danish). The footer links hubs, not the
    seven product categories; the course would put the most important
    categories there.
  - In running text no page has more than five links: inside the course's
    seven or eight.
  - **The gap:** eight repair pages (rens og køling, Windows-installation,
    software og licenser, dataflytning, fejlfinding, samling af pc,
    klargøring af brugt udstyr; reservedele has five) are linked from one
    page, `/reparation`, through one card. Four more are linked from twelve
    pages, but every link is the same card with the same words. Rule 9 asks
    for links from related pages with varied anchors.
  - Blog → commercial: 42 links; commercial → blog: 11.
- **Rule 10, deep content: in place on category pages.** Each ends with the
  other categories, its guides, the FAQ and the sources.
- **Rule 11, content structure:** one template per page type. Model
  coverage exists on category pages (brand lines). No cost table: Kestro has
  no prices, so the honest structure says what sets the price.
- **Rule 12, knowledge graphs:** `docs/seo-knowledge-graph.json`, 19 pages
  (7 categories, 12 repairs). Coverage 35–91 %. The common gaps on category
  pages are the terms, delivery and data-erasure nodes that the site states
  elsewhere but not on the category page. On `/reparation/fejlfinding` the
  primary keyword's own words ("starter ikke") are not in the page body.
- **Rule 13, evergreen:** guides answer standing questions; no year in any
  URL.
- **Rule 14, Search Console:** done. Domain property `sc-domain:kestro.dk`,
  sitemap processed without errors; read through the Windsor.ai connector
  (first reading 21 October 2026, above). Bing Webmaster Tools still waits
  on the owner (it can import from Search Console).

### `mak run`, applied 14 October 2026

The whole method run on the site, as far as the facts allow. Measured by
`mak run` before and after, 136 pages:

| Check                                          | Before  | After                                                                      |
| ---------------------------------------------- | ------- | -------------------------------------------------------------------------- |
| Titles 50–60 characters (all ≤ 580 px)         | 91      | 131 (the five left: four legal pages, and the English tablets title at 61) |
| Descriptions 145–160 characters (all ≤ 920 px) | 23      | 61; the rest sit at 850–920 px, a full snippet                             |
| Primary keyword in the H1                      | 5 of 77 | 67 of 77                                                                   |
| Product categories linked from every page      | 0       | 7 (footer)                                                                 |
| Repair pages with one link in                  | 8       | 0 (three to six each)                                                      |
| Blog → commercial links                        | 42      | 52                                                                         |
| Knowledge-graph coverage, categories           | 35–76 % | 67–88 %                                                                    |
| Knowledge-graph coverage, repairs              | 50–91 % | 75–100 %                                                                   |
| FAIL                                           | 0       | 0                                                                          |

What changed:

- **Rule 5.** 61 descriptions lengthened with the main entity, its synonym
  and a true call to action (pre-launch: a written quote, a price before
  work, a non-binding enquiry; never an order). 40 titles moved into
  50–60 characters. H1s carry the search phrase through an `h1` field on
  categories, repairs and services, "Brugt <model>" on model pages, and new
  headings on five hubs and five guides.
- **Rule 9.** Each repair links four related repairs
  (`relatedRepairs` in `lib/repairs.ts`); guides link the repair that does
  what they explain, with anchors in the searcher's words; the footer has a
  Products group.
- **Rule 12.** Each category answers "Hvordan bliver … klargjort og
  leveret?" with sentences the service pages already state.

Kept on purpose:

- The front page, fleet, quality, models and contact H1s, and the guide
  "Refurbished eller brugt" (its question reads better than the keyword).
- Danish URLs.
- The legal pages' short titles.

Waits on the owner:

- **Search Console:** a Domain property for kestro.dk, its TXT record added
  at one.com (the domain's DNS), and the sitemap submitted. Bing Webmaster
  Tools can import it.
- **Danish page-one evidence** for the 19 informational keywords on
  commercial pages (rule 3) and for the brand, use and feature parents
  (rule 2).
- **Keyword Planner exports** for the seeds (rule 6).
- **Knowledge-graph questions** (rule 12) that need Kestro's own answer:
  warranty terms while pre-launch, swollen batteries, original or
  compatible parts, which brands and models the repairs cover (rule 11's
  model coverage), Microsoft 365 licences.

### Audit, 15 October 2026

A bug crawl and `mak run` on the build of `5535e39` (with the mobile hero,
fleet scene, grade comparison and repair viewer that landed the same day).

Bug crawl: all 136 sitemap pages, at 1440 px and on a 390 px phone, read in
a real browser.

| Check                                               | Result                                            |
| --------------------------------------------------- | ------------------------------------------------- |
| Page errors, console errors                         | 0 (WebGL notices from the software renderer only) |
| Broken internal links, of 202 distinct targets      | 0                                                 |
| In-page anchors pointing at a missing id            | 0                                                 |
| hreflang alternates answering anything but 200      | 0                                                 |
| Broken images, images without `alt`                 | 0                                                 |
| Horizontal overflow, elements wider than the screen | 0                                                 |
| Duplicate ids, controls without a name              | 0                                                 |
| Production runtime errors (Vercel, last 7 days)     | 0                                                 |
| `npm audit --omit=dev` (what ships)                 | 0                                                 |

Fixed:

- **Two page entities on one URL.** The five category pages with models
  described themselves twice in JSON-LD: PageSchema's CollectionPage
  (`#webpage`) pointing its `mainEntity` at a second CollectionPage
  (`#collection`) that held the model list. The second node is now the
  `ItemList` it always described.
- **Favicon too small for search.** The only icon was 32 px; Google shows a
  site icon beside results only at a multiple of 48 px, so every result
  showed the generic globe. `app/icon.tsx` now renders 32, 48 and 192 px,
  and `/favicon.ico`, which answered 404, serves the 48.
- **The grade dialog on /kvalitet** gave the page back (scrolling, and
  focus on the button that opened it) only when its `close` event landed,
  a task after the dialog had shut; verify caught it once in two runs. It
  now restores on `cancel` and in the close buttons, before it shuts.
- **Rule 9.** `/maskinen` and `/ydelser` had one page linking in. Both now
  have three (quality, the RAM guide; the fleet and sell-to-us pages). Four
  repair pages whose every link in carried the same card text now also get
  a guide link in the searcher's words ("Larmer den eller bliver varm?",
  "En revnet skærm", "Slidt eller forkert tastatur", "Licenser til
  firmacomputere").

Kept on purpose:

- **Product without `offers`** on the 36 model pages. Search Console will
  list them as invalid product snippets; that is the price of not
  publishing a price Kestro does not have (see the note in
  `app/[lang]/modeller/[slug]/page.tsx`).
- **Descriptions 133–144 characters** on about 70 pages: all inside the
  binding 920 px, a few characters under the 145–160 guide.

Waits on the owner, as before, plus:

- **Build-time advisories.** `npm audit` reports 9 (7 high, 2 moderate), all
  in Tailwind 3's file watcher and `eslint-config-next`, which run on the
  build machine and are not shipped. `braces` has no patched release; the
  only fix is Tailwind 4, a migration of the whole stylesheet set-up.

### Education Expansion, 16 October 2026

The existing knowledge section now has eleven Danish articles and eleven
English mirrors. Three new articles cover memory-price context, refurbished
versus new laptops, and model-specific upgrade limits. Four existing guides
(RAM, Windows 11, repair decisions and Windows 10 servicing) were refreshed.
The homepage hero, graphics pipeline, commercial routing and dependencies
were not redesigned or replaced.

- `npm run verify`: content gates, production build and browser checks passed;
  all 65 security cases held.
- Independent sitemap crawl: 142 URLs, no response, canonical, hreflang,
  heading, metadata, image-alt or internal-link issues.
- Focused education QA: 20 route/viewport combinations at 320, 390, 768,
  1440 and 1920 pixels, no horizontal overflow or missing visible images.
  Desktop/mobile screenshots and upgrade tables were visually inspected.
- New articles are in site search and the Danish Atom feed. Feed publication
  dates match Article dates; refreshed articles retain their original dates.
- The six new-language snippets fit the 580/920-pixel title/description
  budget. All six descriptions are 145–160 characters.
- Article and WebPage publication/modification dates agree. Per-article
  dates override the age of the shared route template.

Keyword map: 213 rows; demand, CPC and difficulty remain unknown.
No paid market report, media generation or advertising was purchased.
See `docs/seo-education.md` for source boundaries and outcome measurement.
Search Console traffic and indexing improvement are not yet measured.

### Bilingual Education SEO, 16 October 2026

Scoped to the existing eleven articles in Danish and their eleven English
translations. Existing URLs, self-canonicals, reciprocal language alternates
and sitemap entries were already correct and remain in place.

- Localized the remaining older article snippets around the question each
  article answers. All 22 title/description pairs fit the 580/920-pixel budget.
- Article, Open Graph and Twitter metadata now identify the illustration
  actually shown on the article, with its localized alt text and dimensions.
  Article pages allow large image previews; this is permission, not a promise
  of a rich result or ranking improvement.
- Each language's knowledge hub has an ItemList matching its visible reading
  list, referenced by its CollectionPage.
- Corrected data-erasure advice against Microsoft and NIST: a consumer reset
  or deletion of one encryption-key copy does not prove verified sanitization.
  Original publication dates remain; the revised guide has a real update date.
- The keyword map has 218 rows and ten explicit English article primary
  targets. The PC-building guide remains deliberately untargeted. Unknown
  search volume, CPC and difficulty remain unknown.

Verification of this change:

- `npm run verify`: content, production build and browser checks passed;
  all 65 security cases held. Persistent checks now cover all 22 article
  language variants and both hub reading lists.
- Independent rendered-HTML audit: 22 article variants passed language,
  metadata, canonical, reciprocal hreflang, article dates, actual-cover and
  language-switch checks; all eight referenced cover assets returned 200.
- Independent full sitemap crawl: 142 URLs, no detected response, canonical,
  hreflang, heading, metadata, image-alt or internal-link issues.
- The revised English guide was visually inspected at 390 and 1440 pixels.

No homepage redesign, new routes, dependencies, paid media or advertising.
Google indexing and post-release search traffic are not yet verified; the
connector does not provide URL Inspection or request-indexing capabilities.

### Practical guides, 17 October 2026 — release checks pending

The owner approved four task guides in the existing knowledge tree:
checking reported battery capacity, checking RAM usage, identifying HDD or
SSD storage, and investigating a slow computer. Each has a Danish route
and an English mirror. The keyword map records their distinct informational
intents, with unknown volume, CPC and difficulty. Danish and English SERP
evidence remains pending; no ranking or traffic improvement is claimed.

Two manual calculators support the guides. The battery calculation divides
reported Full Charge Capacity by Design Capacity; it is separate from
current charge and does not diagnose safety or predict runtime. The RAM
calculation uses user-entered usable and used memory, checks their
consistency and reports a snapshot. It does not measure RAM frequency,
memory errors or a need to upgrade. Values are calculated locally and are
not uploaded. The performance guide teaches Task Manager observations;
browser measurements cannot isolate physical CPU or RAM speed. Storage
identification does not certify drive health.

Four new knowledge graphs record those task entities and limits. The slow
computer secondary query now points to the diagnostic guide; the existing
repair-versus-replace guide keeps its economic decision intent. Existing
commercial repair URLs and model-upgrade guides remain separate. The task
photographs are illustrations, not model-specific service instructions.

Release validation: `npm run verify` passed against a clean production build,
including structure, metadata, rendered contrast, navigation, motion,
calculator interactions, responsive layouts and the security checks. Eight
bilingual practical-tool scenarios and eight article/image metadata variants
also passed targeted checks. Production delivery uses the existing
`claude/nextjs-14-scaffold-qycd1n` branch and Vercel integration. The deployed
commit is checked separately through `/api/version`; Search Console indexing
and traffic require post-release observation.

### New sections reviewed, 19 October 2026

The practical guides, the three new articles, the products hub and the
category copy that landed between 15 and 17 October, read on a phone and at
1440 and 1920 px, then measured with `mak run`. 150 pages.

| Check                                       | Before                                                              | After    |
| ------------------------------------------- | ------------------------------------------------------------------- | -------- |
| FAIL                                        | 0                                                                   | 0        |
| Rule 9: page that matters with one link in  | 1 (`/vejledninger/tjek-batterikapacitet`)                           | 0        |
| Knowledge-graph coverage, categories        | 67–88 % after the rewrite dropped "funktionstest" and Danmark/Norge | 83–100 % |
| Bug crawl, 150 pages × 2 widths             | 0 errors, 0 broken links of 218, 0 overflow                         | same     |
| Duplicate article images on `/vejledninger` | 3 pairs                                                             | 0        |

Changed:

- **Practical guides.** The battery calculator says what its number means, in
  the same four bands as `/reparation/batteriskift` (one source,
  `lib/battery-bands.ts`). The browser check compares a run with the first
  one, which is the guide's last step; a rate on its own meant nothing. Each
  page says its caveat once, the AI-image note is one short line, and four
  leads and headings were rewritten in plainer Danish and English.
- **Articles.** The RAM-price article opens with the answer; the
  refurbished-or-new and upgrade articles lost a filler sentence each.
  Their `updated` is 19 October because their words changed.
- **Category FAQ.** "Funktionstest" and delivery to Danmark/Norge are back,
  as advice to get in writing rather than as a promise.
- **Links in.** The battery, RAM and troubleshooting repair pages link the
  guide that measures the problem first; the used-laptop checklist links the
  battery guide.

Waits on the owner, as before.

### External laptop recommendations, 11 November 2026

The existing laptop category now separates editorial recommendations with direct
external purchase links from Kestro's own future range. Danish and English keep
their existing URL, title, description, H1 and canonical. Three exact retailer
configurations are documented in the source registry; merchant identity,
business/personal purchasing and condition caveats are visible before leaving.
There are no copied retailer photographs, persistent live-stock badges, invented
prices or Kestro Offer markup. The future range is a plan with unconfirmed prices
and timing. The keyword map and pillar routes are unchanged; no new search intent
or page was created. The category's current content date is already 11 November.
The date generator was not run against the shallow checkout.

The implementation brief is `design/art-direction/external-laptop-recommendations.md`.
The release gate includes a bilingual external-merchant handoff check, including
native links without JavaScript and the exact seller destinations. Publication
requires the full existing verification/security/admin-workflow gate.

# Product browsing and model photographs — 11 November 2026

The product hub now has one visual directory of the same seven categories.
Its title, description, H1, canonical, hreflang and URLs are unchanged; the
opening copy is shorter and existing buying guidance remains server-rendered
inside native disclosures. Category and guide destinations are preserved.

The laptop category reaches exact licensed model photographs without a large
generic hero ahead of them. T14 Gen 2 and EliteBook 840 G8 are the two visual
starting points; Latitude 5420 remains a secondary external comparison.
Their exact retailer destinations and purchase/condition notices are intact.
The model-photo notice distinguishes the image from the seller's particular
unit, keyboard and condition; source, author and licence credits are available
without JavaScript. No photograph is used to claim stock or a sales Offer.
See `docs/media-licenses.md` and `design/art-direction/product-browsing-refresh.md`.

# Pricing collection — 11 November 2026

The four existing `/priser` references now form an image-led collection with
explicit model-photo/illustration labels, a visible 14 October 2026 read date,
and the VAT/service-fee/shipping basis beside the grid. These remain historical
retail examples, not Kestro stock, selling prices or new sales Offers. The
original amounts, fees, source URLs and H1/metadata/canonicals are preserved.

Each non-binding enquiry carries the reference's full model and configuration,
including generation, SFF case and keyboard, into the existing quote form.
The model-page budget boxes now show the historical read date too. External
source links are labelled historical because today's default variant may
differ. Exact T480/T14 images and original, visibly schematic Dell artwork
are documented in `docs/media-licenses.md`; no retailer image is hotlinked.
The prelaunch notice and all existing model/specification links remain.

# Laptop pictures: real photographs only — 11 November 2026

The owner ruled that every laptop shown must be a real photograph of that
model. The seven laptop illustrations (X1 Carbon, L14, EliteBook 840,
ProBook 450, Latitude 5410, Latitude 7490, ZBook 15) were deleted; those
cards and model pages now open without a picture, and their image alt texts
are gone with them. Only the T480 (owner photos) and T14 (CC0) carry a
model photo. Commons candidates for the 7490 and X1 Carbon are listed in
`docs/media-licenses.md`; the other five need the owner's own photographs.
Image search for these pages waits on real photos; no URL, title, H1 or
canonical changed.

# Model photographs: a second search — 12 November 2026

Every catalogue model and the Latitude 5420 recommendation was searched
again on Wikimedia Commons and Openverse. Two models gained real, licensed
photographs of the exact model: the Dell Latitude 7490 (Ahunt, CC0) and the
Dell Dock WD19 (Raimond Spekking, CC BY-SA 4.0, two views, cropped). The
WD19's illustration was removed. Each photo carries an alt text describing
what it shows and a visible credit; the files and their changes are in
`docs/media-licenses.md`, which also lists every model still without a
photograph and where it was looked for. No URL, title, H1, description or
canonical changed.

The ThinkPad Ultra Dock gained one too (Paowee, CC BY-SA 4.0, margins
trimmed, shown whole at about 2:1); its illustration was removed. The X1
Carbon candidate on Flickr stays unused: only its 1024 px size is reachable
from here, under the 1200 px minimum. No URL, title, H1 or canonical changed.

How the catalogue uses them (12 November 2026):

- **Image sitemap.** Every model page with photographs lists them as
  `<image:image>` entries in `app/sitemap.ts`, read from `model.images`, so
  a new photograph is listed without another edit. Illustrations are left
  out: they are not a picture of the model.
- **Photographs first.** Every shelf of model cards (the catalogue groups,
  a category's models, a model page's related row, the four-model shelf on
  /produkter) shows photographed models first (`lib/model-order.ts`). The
  ItemList structured data keeps the catalogue's order.
- **The X1 Carbon candidate is closed.** Its screen shows personal data,
  and blurring a stranger's screen to use the photo is not worth a
  retouched product image. The X1 Carbon, L14, EliteBook 840 G5/G6, ProBook
  450 G7/G8, Latitude 5410, ZBook 15 G5/G6 and the Latitude 5420 wait for
  the owner's own photographs.

# Model photographs: more views — 12 November 2026

Two galleries gained a second or third licensed view of the exact model: the
ThinkPad Ultra Dock with a ThinkPad T470 docked (Paowee, CC BY-SA 4.0) and
the Dell WD19 from the front (Raimond Spekking, CC BY-SA 4.0). The card image
of each is unchanged. The OptiPlex 5060 Micro photograph on Commons stays
unused: the card's 4:3 crop cuts the upright machine in half. No URL, title,
H1, description, canonical or word of page copy changed.

# "Har I brug for den nu?" on every model page — 12 November 2026

The owner asked that each model say Kestro does not have it yet and point to
where it can be bought meanwhile. Every model page now has that section under
its header (`components/RetailLinks.tsx`): "Vi har ikke {model} på lager
endnu", the retailers whose own search showed that exact model, and a link to
ask Kestro to source it.

- The links come from `lib/retail-links.ts`, checked on 12 November. Only
  refurbed could be checked; Proshop and Dustin (Cloudflare 403), Amazon.de
  (refuses automated search) and Elgiganten (results never render for an
  automated client) are left out until someone checks them by hand
  (`docs/retail-links.md`).
- Outbound links carry `rel="noopener noreferrer nofollow"`: a search page
  is not a source the page vouches for.
- No retailer photo, price or "best price" claim is shown. The footnote says
  the shops are independent and Kestro earns nothing from the link.
- The FAQ answer "Har I {model} på lager?" stays: it answers a question
  buyers type, which is a different job from the section's notice.

### `mak run`, 16 November 2026 — after the ThinkPad generations

Run on the build with the 50 Lenovo generation pages, the rebuilt products
hub and the corrected /modeller description. 256 sitemap pages.

- **FAIL 0.** Titles ≤ 580 px and unique on 256/256, descriptions ≤ 920 px
  and unique on 256/256, one H1, canonical = page, charset first and no
  skipped heading level on every page. No orphans, no vague anchors.
- **Fixed in this pass:** /modeller and /en/models said "18" models after the
  list had grown to 68; the count now comes from `lib/models.ts` (146 ch /
  905 px and 147 ch / 917 px at 68 — a three-digit count must be measured
  again). The products hub description dropped tablets, which the hub no
  longer lists (146 ch / 894 px, EN 145 ch / 915 px).
- **Accepted warnings.** Five descriptions under 145 characters
  (X1 Carbon, WD19, USB-C Dock G5, two guides) already sit at 880–905 px;
  every longer draft measured 945–990 px, over the binding 920. Eighteen
  titles at 61–63 characters are inside 580 px. The H1s without the full
  primary keyword (front page, /flaadeloesninger, /kontakt, three guides)
  are deliberate and unchanged.
- **Rule 9.** 58 pages get their links from one anchor text — model pages
  linked by their own name from the catalogue and the related shelf. The
  name is the precise anchor; varied anchors belong in running text on the
  guides, which is the next step there.
- **Rule 12.** Category pages miss the "pris" node (and docks, monitors,
  mini PCs, phones the "genbrug" node). These are questions for the owner,
  not sentences to write: Kestro has no prices yet.
- **Rule 3.** 19 informational secondary keywords sit on service and quality
  pages. Each needs a Danish page one read before it moves; Search Console
  will show which of them get impressions first.
- `docs/seo-internal-links.csv` and `docs/seo-pillar-cluster.csv` are
  regenerated from this run; the pillar sheet now holds the generation pages.

# Prices page: a price table, apart from the products hub — 17 November 2026

The owner found `/priser` and `/produkter` hard to tell apart. The cause was
the prices page itself: Kestro has no selling prices, so the page showed four
catalogue models as product cards (photograph, model name as heading,
"Detaljer" and "Spørg om pris" on every row), and three of the four pictures
were the very files the products hub uses for its categories.

Rule 1 (one page per search intent) keeps both URLs: "hvad koster brugte
computere" asks a cost question, "brugte computere til virksomheder" looks
for a range. What changed is what `/priser` answers with.

- The four references are one table: model, configuration, retailer price,
  source. No pictures and no per-row enquiry; the model name links to its
  specification page, so the internal links stay.
- "Hvad afgør jeres pris?" is open and second, as six plates, instead of a
  folded line at the bottom.
- One call to the quote form, after the explanation.
- The H1 takes the page-title size; it had the size of the H2 under it.
- Title, description, URL, canonical, the FAQ markup and the dated figures
  are unchanged. No `Offer` markup.

## /priser, second pass — 18 November 2026

Eleven findings on the table version, all fixed:

1. The read date and "pr. enhed" stood in the lead and again under the table
   heading. The lead keeps them (a quoted first paragraph carries its date);
   the table note says only what the lead does not.
2. The rounding up to whole 100 kr. was only in the folded calculation, so a
   buyer who followed a source met 2,692 DKK beside a 2,700 DKK row. It is now
   in the visible note.
3. Two hairlines 27px apart under the table (the fold's own border and the
   section's).
4. "Opdateret" and the pre-launch notice sat between the table and the
   factors that explain it. The date is under the lead; the notice follows
   the call to action, where an order would be attempted.
5. Two factor cards ran to two sentences; each is now a title and one.
6. On a phone the six factors took 924px; tighter plates, 808px.
7. The lower half said the factors three times: "Hvorfor vejledende", "Send
   os jeres behov" and "Det står i tilbuddet" each listed them again.
8. One heading level in four sizes (34, 20 and 12px h2). Every h2 is now
   `t-h2`; the questions are h3 in the site's FAQ.
9. The page's only call to action was 3,300px down on a phone, after those
   lists. It is under the factors, at 2,400px.
10. A consumer-law note (two-year reklamationsret on forbrugerkøb) closed a
    B2B price page with no sentence leaning on it, which a business buyer
    could read as applying to them. Removed here; it stays on /kvalitet, the
    guides and the repairs pages, where the text uses it.
11. The opening answer was 14-16px under a 44px heading; it takes the lead
    size of the products hub, and its date no longer breaks across lines.

The three questions (why indicative, does a quote cost anything, what is in
the quote) are the FAQ and its schema; the third is new as a question and
keeps the old list as its answer. Title, description, URL and canonical are
unchanged.

## /produkter review — 18 November 2026

The products hub, read the same way as /priser:

1. Each category card's link was named from its picture first: a screen
   reader said "Referencefoto: åben Lenovo ThinkPad T480 som eksempel på en
   erhvervsbærbar" before "Bærbare computere", on every card. The link is now
   named by its heading and count ("Bærbare computere 59 modeller"); the
   picture keeps its alt.
2. "Kan I skaffe noget, der ikke står her?" did not answer the question in
   its first words. It opens "Det undersøger vi gerne".
3. "Hvilken Windows-version kommer computerne med?" opened with an
   instruction. It opens "Det aftales for hver ordre".
4. At 320px the H1 broke at the hyphen of "IT-udstyr", and at 390 the lead
   broke "mini-pc'er" the same way. Hyphenated compounds stay whole, and the
   H1 wraps greedily on a phone instead of balancing "skaffer" onto a line of
   its own.
5. The entrance to the 68-model comparison stood alone under the gallery
   between two hairlines. It joins the price and enquiry links under the
   lead; the bar and both rules are gone.
6. "Opdateret" sat at the end of the section, after the folded buying help.
   It is under the lead, as on /priser.
7. The buying-help heading used an ad hoc text-lg; it is on the type scale
   (`t-h3`).
8. "Skriv til os" appeared in the FAQ heading and again in the closing
   section a screen below; the FAQ's copy is off on this page.

Left for the owner: the header menu and the footer still list tablets and
smartphones, which the hub no longer shows. Title, description, URL and
canonical are unchanged.

## Products menu = products hub — 18 November 2026

The owner left the question of tablets and smartphones in the menu to us.
The header menu (desktop and mobile) now lists the hub's five types, from
one list in `lib/categories.ts` (`directoryCategories`). Tablets and
smartphones stay in the footer, last in the product column: their pages
keep an internal link from every page, no URL moves, and the sitemap is
unchanged. The menu also says "Dockingstationer", as the hub and footer do,
instead of "Dockingstationer og tilbehør" for a page with only docks
(`menuCategoryName`).

## Site review with the newest Anthropic skills — 18 November 2026

`anthropics/skills` read on 18 November: the project's frontend-design,
canvas-design and theme-factory are identical to it; webapp-testing was
added. Findings on all 256 sitemap pages:

- **webapp-testing crawl (390px, after networkidle):** 0 console errors,
  0 failed requests, 0 broken internal links (256 checked), 0 horizontal
  overflow, every image with alt, one H1 per page.
- **mak:** FAIL 0, orphans 0; the warnings are the accepted ones above.
- **Lighthouse** (front page, laptops, T480, a guide, /tilbud, /kontakt):
  accessibility, best practices and SEO 100; performance 89–97.
- **Fixed — label in name (WCAG 2.5.3), 110 model pages:** the retailer
  cards' aria-label replaced the card's own words, so "Se udvalget" and the
  retailer's name were not in the link's name. The words now name the link
  and the context follows in screen-reader text.
- **Fixed — dates in capitals:** six templates set "Opdateret 16. nov.
  2026" in the tracked capitals of `.label` ("OPDATERET 16. NOV. 2026");
  frontend-design lists all-caps labels as a generated-page tell, and the
  hubs already used sentence case. 216 date lines now read normally.
- **Fixed — one list two ways:** the front page cards joined brands with
  middle dots ("Lenovo · HP · Dell") while the products hub wrote "Lenovo,
  HP og Dell". The front page now writes the sentence.
- **Left for the owner (brand decision):** frontend-design's calibration
  counts an arrow after 2,569 links and buttons (about ten a page), 1,283
  tracked-capital labels and 923 strings joined with middle dots. They are
  the site's current look, not errors; reducing them is a design direction
  to choose, not a fix.

## Product and model pages — 20 November 2026

`mak audit` on the 7 category pages and 68 model pages, both languages.
Before: FAIL 0, 86 warnings site-wide; titles in 50–60 characters 233/256;
primary keyword in the title 127 pages.

- **Model titles, keyword first.** Every ThinkPad, ThinkCentre and
  ThinkVision title dropped "Lenovo" (snippets.md: people type "thinkpad
  t480"), so the primary reads in order at the start: "Brugt ThinkPad T14
  Gen 4: specs, fordele og ulemper | Kestro". "specs" went back in where it
  fits. The X1 Carbon, X1 Yoga, X1 Nano, X1 2-in-1 and X13 Yoga titles had
  no "ThinkPad" at all; they have it now. English reads "pros and cons"
  where it fits, "pros, cons" only for the two X1 Carbon titles that
  otherwise pass 580 px.
- **English categories:** monitors carries its primary ("Refurbished
  monitors for the office — 22 to 27 inch", the same range as the Danish
  page); tablets is inside 60 characters.
- **Price, on every category page (rule 12).** The knowledge graph's "pris"
  node was missing on six of seven categories: a buyer's first question had
  no answer. A new FAQ, "Hvad koster brugte <kategori>?", says what the
  price depends on and that it is confirmed in writing, and links /priser:
  its dated budget references where the category has one (laptops,
  desktops, monitors), its price drivers where not. No figure is written.
- **Reuse:** the "Hvorfor brugt frem for nyt?" answer says "genbrug" in so
  many words. Tablets ask for documentation that previous data was erased.
  All seven categories now cover their whole graph.
- **Internal links (rule 9).** A ThinkPad page's related rows showed only
  ThinkPads, so the HP and Dell laptop pages were linked from the category
  list and the model index alone (2–6 pages). When a series fills the three
  related rows, a fourth shows the same kind of machine from another maker,
  within an inch of size. Links in: EliteBook 840 2 → 7, ProBook 450 2 → 8,
  ZBook 15 2 → 10, Latitude 5410 3 → 9, Latitude 7490 6 → 13.
- **Chrome:** three leftover arrows on the category and model pages
  (brand pills, guide pills, "Se alle …") are gone.

After: titles in 50–60 characters 251/256, primary in the title 142.

**Left as they are, with reasons:**

- Ten descriptions under 145 characters (X1 Carbon, WD19, USB-C Dock G5
  and seven English) already fill 868–916 of the 920 px Google shows; more
  characters would be cut. The pixel limit binds.
- The laptop category title is 62 characters but 554 px, and it carries
  "til erhverv" and "dansk tastatur", both keywords in the map.
- 29 model slugs have more than five words (x1-carbon-gen-10 and the like).
  URLs never move.
- The model pages' incoming anchors are the model name everywhere. For a
  product name that is the precise anchor; varying it would mean writing
  "this laptop" and the like.

## SEO weaknesses review — 24 November 2026

The owner asked for the problems and errors that weaken the site. Search
Console could not be read: Windsor.ai has paused reads until four of the
five connected Search Console accounts are removed (the owner's, in
Windsor). Checked instead: the live domains and robots.txt through Vercel,
`mak run` on the build, every sitemap page's status, robots, canonical,
hreflang and structured data, click depth, and Lighthouse on five pages.

Clean: all 256 sitemap pages answer 200, none is noindex, every canonical
points at itself on `https://www.kestro.dk`, the bare domain redirects there
permanently, hreflang is reciprocal on every page, every page is within two
clicks of a front page, every image has its size set, no runtime errors in
seven days, Lighthouse SEO, accessibility and best practices 100.

**Fixed:**

- **136 invalid structured-data items.** Every model page, in both
  languages, marked the model up as a `Product` without `offers`, `review`
  or `aggregateRating`. Search Console's product reports count each one as
  an invalid item. Kestro has no prices, so the model is now a `Thing` with
  `additionalType` ProductModel: the same name, description and pictures,
  nothing Google validates as a product for sale.
- **The consent banner was the slowest paint.** It existed only after
  hydration, and as the largest text on a first visit it was the Largest
  Contentful Paint. On the laptop category, measured in a throttled phone
  browser, LCP went from about 2.3 s to about 1.5 s (equal to the first
  paint): the banner is now in the server's HTML, first in the document,
  and a script at the top of `<body>` shows it before the first frame when
  no answer is stored. Without JavaScript it stays hidden, as before.
- **robots.txt** no longer carries `Host:`, a Yandex directive Google and
  Bing ignore and testers list as unsupported.

**Left as they are:** the five short descriptions (they fill the 920 px
Google shows), six H1s without the full primary keyword (the front page's
H1 among them; a visible design decision for the owner), and the laptop
category's 62-character title (554 px, with two mapped keywords).

**Waits on the owner:** freeing Windsor so Search Console can be read
again; in Search Console, URL inspection and "request indexing" for
`/produkter/baerbare-computere` and `/produkter/skaerme` (no impressions up
to 21 October), and a look at the product report after the next crawl,
where the 136 invalid items should drop; Bing Webmaster Tools.

## Site review against current practice — 25 November 2026

The owner: review the site, fix its problems, by today's methods. Google's
November 2026 core update started rolling out on 10 November, and Chrome
began publishing experimental soft-navigation versions of LCP, INP and CLS
in CrUX in October (stable Core Web Vitals unchanged; Search Console moves
to the new data once they graduate, aimed at May 2027). Neither asks for a
change here; both reward what the site already does. Checked on a local
production build: axe-core with the WCAG 2.2 AA and best-practice rules,
and html-validate, over all 256 sitemap pages and the 404 at 390 px;
Lighthouse mobile on nine templates; `npm audit`; the live headers.

**Clean:** every page 200, no console errors, no failed requests;
Lighthouse accessibility, best practices and SEO 100 on all nine,
performance 92–98; no runtime errors on Vercel in seven days.

**Fixed:**

- **Next 15.5.28 had three moderate advisories** (image optimiser SVG
  bypass, cookie exposure through an Edge header, response injection when
  self-hosted). 15.5.29 is the patched release; `npm audit` is at zero.
- **Label in name (WCAG 2.5.3), 131 pages.** A voice-control user says the
  words on a button. "Forespørg" was named "Spørg om modellen: …", a
  catalogue title named without its format line, and the five product
  category cards by title and count only. Each name now contains what is
  seen, the visible word first; the category cards put their words before
  the picture in the document and the picture first on screen.
- **The language hint was loose content above the header** (axe region,
  128 Danish pages) and English text read with Danish pronunciation. It is
  a named `<section lang="en">`.
- **Invalid HTML.** The 404 nested `<html>` in `<html>`, the outer one
  without `lang`: it is `app/global-not-found.tsx` now, Next's convention
  for a root layout under a dynamic segment (`app/not-found.tsx` re-exports
  it for /produkter/<typo>, which middleware rewrites and Next renders on
  demand; without it that address showed Next's own English 404). Block content in a `<span>`
  (the forged panel's face, 32 pages), a `<span>` as a child of `<ol>` (the
  repair steps' rail, now `::before`), a `<nav>` after a `<figcaption>`
  (the fleet stage label, now a `<p>`), an empty table header, and
  duplicated classes.
- **The largest picture was not marked as such.** On the product hub, the
  guides, the fleet page, the buyback page and the model pages, the LCP
  image was preloaded but not `fetchpriority="high"`, which Lighthouse's
  LCP discovery check asks for. One image a page has it, never three.
- **Permissions-Policy** dropped `interest-cohort`, FLoC's name, which
  Chrome reports as an unrecognised feature.

**Left as they are:** the two render-blocking stylesheets (inlining them
measured worse, 12 October); `<link rel="preload" imagesrcset>` without
`href`, which html-validate flags and the HTML standard allows;
`aria-label` on the form's `<fieldset>` rather than a `<legend>`, which is
an accepted name for a group. AVIF was not turned on: it doubles the image
transformations Vercel counts, and there is no budget for that.

**Not done, for the owner to decide:** Next 16.4 is the current major.
Next 15 still gets security releases (15.5.29 is one). Moving is a
migration, not a bump: Turbopack builds by default and refuses this
project's webpack setting, image qualities other than 75 must be listed,
middleware is renamed proxy. Worth doing as its own change, verified on its
own.

## One page per model line, and /modeller apart from the laptops — 25 November 2026

The owner approved items one and two of the day's SEO diagnosis.

**Measured first** (5-word sequences of each page's `<main>`, local build):
the 68 Danish model pages were 54% of the Danish site, a model page had a
median of 16% text of its own (lowest 11%), and 54 of 68 shared more than
half their text with their nearest sibling. 50 of them — the ThinkPad
generations — arrived on 14 November, inside the November 2026 core update.
And 59% of the laptop category's text stood on `/modeller` too, which listed
all 68 models card for card; the category had no impressions in three
readings while laptop searches reached `/modeller`.

**One page per line is indexed** (`lib/model-index.json`, read by
`lib/model-index.ts` and by the catalogue check). The lead is the line's
original page where it has one (T14, X1 Carbon, L14); otherwise the
generation with a real photograph, then the most text of its own within the
line, then the earliest generation. 35 generations, 70 URLs with English,
carry `noindex, follow` and left the sitemap (256 → 186 URLs). No URL moved:
each is online, linked from its line's page — which now lists every
generation of the line, not three — in the laptop category and in site
search. A generation goes back by leaving the list once it has something its
siblings do not: an owner photograph, a test, a real difference written up.
The keyword map's 35 "thinkpad … gen N brugt" rows point at the line's page
as secondaries until then. The verify gate now fails a sitemap URL marked
noindex and a held-out page that is indexable, missing or listed.

**`/modeller` shows one model per line** — 33, the indexed set — and says
where the other generations are; the laptop category keeps all of them. The
category's text found on `/modeller` went from 59% to 33%. The two pages now
answer different questions: which lines there are, and which laptop to buy.
`/modeller`'s description was measured again (148 characters, 910 px;
English 146, 918 px).

**To watch in Search Console:** the 35 generation URLs move to "Excluded by
noindex" (expected), the laptop category should begin to collect
impressions, and `/modeller` should keep the series searches ("brugt
thinkpad").

## Informational searches and the empty categories — 25 November 2026

The owner approved items three and five of the day's diagnosis.

**Item three: informational keywords on commercial pages (rule 3).** The
map had 20 informational keywords on service, category and trust pages.
Each was read against page one, searched that day — an estimate from a
non-Danish location, not Google's Danish result:

- **Commercial after all** (shops, vendor pages): "usb-c dock til flere
  skærme" stays on the dock category, "licenser til firmacomputere" on its
  repair page; "udskift batteri i bærbar" (price pages and manuals, mixed)
  stays on the battery service.
- **A guide already answers:** "tjek batteri bærbar" moved to
  `/vejledninger/tjek-batterikapacitet`, "skifte ssd i bærbar" to
  `/vejledninger/hvor-meget-kan-en-baerbar-opgraderes`. Both guides link to
  the service.
- **`/kvalitet` answers:** the grade questions, the complaint question and
  "funktionstest af brugt computer" — its H2s are those questions. It is an
  explanatory page, not a product page, and a guide on the same questions
  would compete with it, so mak's map check now counts it with the blog tree.
- **Not ours:** "opdatering af bærbar" (software updates), "dobbeltskærm
  opsætning kontor", "co2 besparelse ved genbrug af computer" (the source list
  has the E-waste Monitor's volumes, no CO2 figure for reuse).
- **Waiting on a new guide** (a new route needs the owner's yes): "bærbar
  larmer" and "bærbar bliver varm", "overføre filer til ny pc", "computer går
  ned", and "dansk tastatur på importeret computer" with "dansk tastatur
  skift" and "danish keyboard laptop". Page one for each is guides and
  support articles. Rule 3 flags went from 20 to these 7.

**Item five: the two empty categories.** `/produkter/tablets` and
`/produkter/smartphones` list no models, and page one for "brugte
firmatelefoner" and "brugte tablets til erhverv" is retailers' product pages
and marketplace listings. Both, with English, carry `noindex, follow` and left
the sitemap (186 → 182 URLs); the footer still links them and no URL moved.
Their five keywords are untargeted until the categories have models. The
verify gate checks them with the held-out model generations.

## Four practical guides for the last rule 3 searches — 26 November 2026

The owner approved the four guides proposed the day before. Each answers
searches whose page one is guides and support articles, and links to the
service that does the job:

| Guide | Searches | Links to |
| --- | --- | --- |
| `/vejledninger/baerbar-larmer-eller-bliver-varm` | bærbar bliver varm, bærbar larmer | rens og køling |
| `/vejledninger/overfoer-filer-til-ny-pc` | overføre filer til ny pc | ny opsætning og dataflytning |
| `/vejledninger/computer-gaar-ned` | computer går ned | fejlfinding |
| `/vejledninger/dansk-tastatur-paa-importeret-computer` | dansk tastatur på importeret computer, dansk tastatur skift, danish keyboard laptop | tastaturskift, nordisk tilpasning |

- **Practical guides**, the format of the four Windows guides: steps, what
  the result means, the limits, sources. English addresses under
  `/en/knowledge/`, in `lib/routes.ts` and `next.config.mjs`.
- **No picture.** The first four use AI-generated component illustrations;
  these topics have no component to show that another guide does not, and
  no new invented pictures were made. The hero shows the steps as an
  outline instead, and the guides hub lists the four as a row of their own.
- **Sources.** Microsoft's and Dell's documentation could not be read from
  this session (their hosts are outside its network), so nothing new
  entered `lib/sources.ts`. The guides cite only registry entries they lean
  on (Task Manager, BitLocker recovery, service safety, swollen batteries,
  the reset's erasure limits); the keyboard guide cites none. The steps are
  standard Windows procedures; Microsoft citations can be added once the
  documents can be read.
- **Measured:** all eight titles and descriptions within 580 / 920 px and
  their character ranges; each guide's knowledge graph 100% covered; axe and
  html-validate clean.
- **The services step back.** `/reparation/rens-og-koeling` is titled for
  its own job ("Rens af bærbar og ny kølepasta"), `/reparation/fejlfinding`
  for "computer starter ikke"; the symptoms are the guides' searches now.
  `/ydelser/nordisk-tilpasning` takes "dansk tastatur til bærbar" as its
  primary. Three repair pages link to their guide.
- **Rule 3 flags: 7 → 0.** mak run: 0 failures.

## Review of the four guides — 27 November 2026

Read line by line against CLAUDE.md the day after they shipped. What changed:

- **The crash screen is not blue any more.** Microsoft replaced the blue
  stop-code screen on Windows 11 with a black one in 2025; Windows 10 and
  older Windows 11 builds still show blue. The crash guide said "blue
  screen" throughout and had a card titled "blue screen or just black",
  which now reads backwards. It says "error screen" (fejlskærm), names both
  colours once in step 1, and asks for the driver name the new screen shows.
  The graph node is "Fejlskærm og stopkode".
- **Claims made softer where they were universal.** The heat guide said a
  laptop loud while idle *is* dust; its own first step says a background
  program does the same. It now says the cooler is the next place to look
  once Task Manager shows nothing working. The transfer guide's "it is
  rarely the documents" was a frequency nobody measured; it now gives the
  reason instead (what is not in a folder is easier to forget).
- **The keyboard guide keeps its promise.** The summary names US and German
  keyboards; the steps only mapped the US one. Step 4 adds Ö, Ä and Ü and the
  Z/Y swap, says how to type < and > on a US keyboard (switch back), and
  step 2 gives the English Windows path, which an imported machine often has.
- **Phone:** the hero outline is hidden below 768px, where it stacked
  straight above the same five step titles. Key combinations and commands
  ("Windows + R", "perfmon /rel") no longer break across lines.
- **Hub:** the AI-illustration note sits under the pictured guides, not
  under the row that has no pictures.
- All four guides show 27 November as updated; the descriptions were
  re-measured (the heat guide's Danish one 906 px, 153 ch).

## Real photographs only on the knowledge pages — 27 November 2026

The owner asked for real photographs in place of the AI images. Six articles
show a real one (four owner-supplied ThinkPad T480 photographs, the CC0
ThinkPad T14 and the CC BY-SA ThinkPad T470 in its dock); the other eight and
the eight practical guides show none, because no licensed photograph of their
subject exists on the site and Wikimedia Commons is outside this session's
network. Detail in `docs/media-licenses.md`.

- **Image SEO:** an article's Open Graph image and Article `image` are the
  photograph it shows, with `creditText`, `license` and `acquireLicensePage`
  where it is licensed; an article without one names no image, and its
  preview is the site's share image. Verify checks both directions.
- **Hub:** the article lists are text panels (title, one sentence, minutes),
  two across from sm and three from xl; the practical guides are two rows of
  four, the first led by "Langsom computer".
- Twelve AI image files were deleted, so their URLs now answer 404 and leave
  image search; nothing on the site linked to them.

## Design review — 28 November 2026

The owner asked for an expert pass over the graphics and design. Every
template was captured at 390, 1440 and 1920 and read against the design
rules in CLAUDE.md. What changed:

- **Interior headers split from lg.** Om os, Ydelser, Kontakt, Kvalitet,
  Maskinen, the two legal pages, Få et tilbud and the articles without a
  photograph had a 768px column on the left and the right half empty at 1440
  and 1920. They now put the heading left and the lead right, as /priser and
  /produkter already did.
- **Legal pages:** the clause list stands beside the document, in view while
  it scrolls. The terms page lead no longer repeats section 1 word for word.
- **Sælg til os:** the four steps were boxes lit by nothing, numbered twice
  ("01" and "1. Send os en liste") with icons from another set. They are a
  spine with the site's own marks, like the front page's process.
- **Arrows off text links:** /tilbud's side links, the "Videre herfra" and
  related chips and the model card's "Specifikationer" carried a → that
  CLAUDE.md keeps for the one primary action.
- **/modeller:** the lead was cut at the full stop in "én pr. serie" and read
  "… én pr.", with "serie, …" opening the details. It splits at a real
  sentence end now.

Left for the owner: the front page hero, its category cards, /flaadeloesninger,
/saelg-til-os, /reparation and /kvalitet still show AI-generated or rendered
machines.

## Language pass — 28 November 2026

The owner asked for the site's language problems to be fixed. All 264 public
pages were crawled and every unique line (9,885 of them, Danish and English)
was run through LanguageTool 6.8 (Danish and British English rules, local,
from Maven Central) and Hunspell, and the front pages were read in full.

- **The text is in good shape.** No untranslated Danish on the English pages;
  the English is consistently British (enquiry, licence, colour). The checker's
  flags were almost all product names and compounds.
- **Fixed:** "frem for for lidt kraft" (heat guide) and "switched on on the
  old one" (transfer guide); two links whose words ran together in the price
  box ("tilbudBudgeteksempler"); "Read 14 Oct" → "Accessed" on every English
  source list, "Price reference read" → "Price checked", "Read also" → "See
  also"; one "upgradeable" against five "upgradable".
- **Photo credits:** the note after a licence ("video frame", "resized",
  "trimmed") read in English on Danish pages and is Danish there now
  (`lib/credits.ts`); a source title is marked with its own language, English
  by default and Vietnamese for the X1 Nano Gen 2 video, so a screen reader
  does not read it with Danish pronunciation.

## Real photographs on every public page — 28 November 2026

The owner said to continue after the knowledge pages, and to leave the front
page's pictures as they are. /saelg-til-os, /flaadeloesninger, /kvalitet and
/reparation lost their AI-generated pictures; real photographs replaced them
where one fits (the owner's ThinkPad T480 set, a ThinkPad T470 in its dock, a
Dell WD19), and the rest show none. Each picture's alt says what is in it;
licensed ones carry their credit. Detail in `docs/media-licenses.md`.

## Searches on page one, read from Search Console — 2 December 2026

The owner sent the week's queries from Search Console. Read with the method
(`beyond-course.md`, "Reading Search Console"): a handful of impressions at
positions 5–10 with no click is not a CTR signal, so no title was rewritten
for clicks. Pages close to page one get rules 9 and 12: links in and full
answers. The figures stay out of this public file.

**Two held-out generations were on page one for their own names.** The
ThinkPad X13 Gen 2 and P16 Gen 2 pages had carried `noindex, follow` since
25 November (one page per line), yet Google still showed them for searches
naming them. Left as it was, Google would have dropped them on the next
crawl. They are back in the index and the sitemap under the rule's own
condition, a real difference written up: a new section, "Hvad adskiller …"
(`generation` in `lib/models.ts`), says in four points what sets each apart
from its siblings, every figure taken from the specs already on the site
(X13 Gen 2: the only X13 with a network connector, HDMI 2.0, 11th-generation
Intel or Ryzen 5000 with LPDDR4x, the same battery; P16 Gen 2: 192 GB of RAM,
up to 24 cores, RTX Ada, the same chassis). `lib/model-index.json` records
them under `returned`; `/modeller` still shows one page per line
(`linePage()`), and the catalogue check reads the same list. The keyword
map's "thinkpad x13 gen 2 brugt" and "thinkpad p16 gen 2 brugt" are now
those pages' primaries.

**Links in, with anchors that name the target and differ page to page**
(rule 9), from guides that already discuss the subject:

- the RAM price guide from the RAM usage check ("Hvorfor er RAM blevet så
  dyrt?") and from the refurbished-or-new guide;
- the HDD or SSD guide from the RAM usage check ("Sådan ser du, om drevet er
  en SSD") and from the Windows 11 guide;
- the slow computer guide from the RAM price guide (before a panic buy);
- the T480 from the upgrade-limits and Windows 11 guides;
- the T16 Gen 1, which had links from two pages, from the series comparison
  and the standardisation guide;
- the X13 Gen 2 and P16 Gen 2 from the upgrade-limits guide.

The pages themselves already answered the searches in their titles and
headings; the audit found nothing to fix on them (194 pages, 0 failures).

**To watch:** the two generation pages should keep their positions and
leave "Excluded by noindex"; ask for indexing of both in URL Inspection.
Links from other sites are the owner's to win, not the site's to make; the
plan is in the report to the owner.

## `mak run` — 4 December 2026

Run on a fresh build of the commit production serves. 194 sitemap pages.
Search Console was not read: Windsor's free plan reads one account and five
are connected, so its reads stay paused until the owner disconnects four.

- **FAIL 0.** Titles ≤ 580 px and unique 194/194, descriptions ≤ 920 px and
  unique 194/194, one H1, canonical = page, charset in the first 1024 bytes
  and no skipped heading level on every page. No orphans, no vague anchors.
  Keyword map: 316 keywords, 120 URLs with a primary, 0 failures.
- **Production, read through the deployment:** the sitemap lists the same
  194 URLs on www; robots.txt allows every crawler and names the sitemap;
  the X13 Gen 2 page answers 200 with no `noindex`, a canonical to itself,
  hreflang da, en and x-default, and its "Hvad adskiller …" section live.
- **Fixed:** the keyword map's "Title (live)" column still held the old
  generation titles on 33 rows, from before the generations left the index
  on 25 November. It now shows the title of the line page that carries each
  search, and "Keyword in title" says `delvist`: the generation number is
  not in the line's title, by design.
- **Accepted, unchanged:** five descriptions under 145 characters already
  measure 901–920 px (X1 Carbon, WD19, USB-C Dock G5, "reparere eller købe
  ny", Windows 11), so a longer one would break the binding 920. The five
  H1s without the full primary keyword are deliberate, as before; the legal
  titles are short; the laptop category's 62-character title is 554 px.
- **Rule 9:** the laptop category's 31 in-text links and every link to a
  page outside the sitemap go to the held-out generations and the two empty
  categories, reachable on purpose (`noindex, follow`) since 25 November.
  The English privacy policy is linked as "privacy policy" from every page:
  a legal link, where the precise anchor is the right one.
- **Rule 12, two questions for the owner,** not sentences to write: does a
  battery replacement carry a warranty, and on what terms
  (`/reparation/batteriskift`)? Does preparing a used computer include
  erasing the previous owner's data (`/reparation/klargoering-af-brugt-udstyr`)?
  Each page gets its sentence once the answer is known.
- **Still waiting:** the two proposed guides ("it til mindre virksomheder",
  "leasing eller køb af firmacomputere") on screenshots of Danish page one;
  the RAM price guide, last checked against the public reports on
  16 October, before it is offered to the press; CVR and address before the
  directory listings.

## Technical audit with open-source tools — 6 December 2026

The owner asked for the SEO bugs, checked against current practice from
GitHub. The checklist came from three sources read on the day:
marcobiedermann/search-engine-optimization, thedaviddias/Front-End-Checklist
(its SEO and head sections) and the audit list of Lighthouse
(GoogleChrome/lighthouse, core/audits/seo: canonical, crawlable anchors,
hreflang, HTTP status, crawlability, link text, meta description,
robots.txt, structured data as a manual check). Outdated items in those
lists (meta keywords, rel=prev/next, Flash) were left out.

Run against a local build:

- **Lighthouse 12** on 29 page types, mobile: SEO 100, accessibility 100 and
  best practices 100 on every one.
- **Every sitemap page, as Googlebot and as an AI crawler:** one title and
  one description in the head, none in the body; canonical = the page and
  = og:url; da, en and x-default hreflang on every page and reciprocal;
  complete Open Graph and Twitter tags; viewport, favicon and doctype; no
  img without alt or width; no http:// or trailing-slash internal links; no
  nofollow on an internal link; every JSON-LD block parses; every lastmod
  a date; every og:image answers 200 as an image.
- **All 108 fixed redirects** reach a 200 in one permanent hop.
- **llms.txt and the Atom feed** link only to pages that answer 200.
- **structured-data-testing-tool** (Google and social presets): every
  schema valid. Its Article check does not follow `@id` references, so a
  publisher given as the site's Organization node reads as missing there;
  Google resolves it. An article claims an image only where it shows one,
  as before.

Fixed:

- **The share card was Danish on the English pages.** There is now one per
  language, and every page names its card's text in og:image:alt and
  twitter:image:alt.
- **The feed left out the eight practical guides.** It is titled "Artikler
  og guides" and carried the fourteen articles only; it now has all 22.
- **The practical guides' schema named a second, bare Kestro** as author and
  publisher; they now point at the site's one Organization node, as every
  other page does.
- **Core Web Vitals.** /saelg-til-os served four 1448px images unoptimised
  to every phone; they are sized for their box now (LCP 3.8 → 2.9 s in
  Lighthouse's mobile run, score 88 → 95). The 3D viewer on /maskinen drew
  sixty frames a second for as long as the page was open; it now draws
  only while something moves and not at all off screen (blocking time
  145 s → 7 s under Lighthouse's software GL; the rest is the scene's
  one-time setup, which a phone's GPU carries).

Not checked: the 110 links to other sites. This environment reaches no
outside host, so their status is for Search Console or a crawler run from
elsewhere. Still waiting on the owner: CVR and a full address for the
Organization node.

## Search Console, week of 30 November — read 9 December 2026

Read through Windsor again: the owner kept `sc-domain:kestro.dk` as the one
account the free plan reads, and the four other properties were deselected
there (nothing changed in Search Console itself). The last complete week,
30 November to 6 December, was set against the week before. As before, the
figures stay out of this public file; what follows is what they led to.

**What moved.** Impressions rose and clicks held; Denmark's share of
impressions fell, because the English guides drew searches from abroad. The
P16 Gen 2 pages, back in the index since 2 December, now take impressions
and clicks in both languages. The Danish X13 Gen 2 page dropped out of the
results on 30 November: Google crawled it during its week under `noindex`
and has not crawled it since it came back.

**Rule 5, the English HDD or SSD guide.** It took hundreds of impressions a
week at positions 7–9 with almost no clicks, and nearly every query was a
variant of one question: how to check, know or tell whether a drive is an
SSD or an HDD. The title now leads with that question ("How to check if you
have an SSD or HDD in Windows"), and the description answers it first (Task
Manager, Performance, then Disk) before the M.2, SATA and NVMe part (551px
and 912px, measured). The keyword map's English row takes the question as
its primary. The Danish page keeps its title: its searches are few and ask
"hdd eller ssd", not how to check.

**Rule 9, the crash guide.** "Computer keeps crashing" went from a handful
of impressions to well over a hundred, at positions around 7 to 11 for its
own questions, with three links in against a site median of six. The two
guides whose limits already send a crashing machine to troubleshooting now
link to it: the slow computer guide ("Hvis computeren går ned eller
fryser") and the RAM usage guide ("Blå skærm? Find mønsteret i
nedbruddene").

**Checked, nothing to do.** The English addresses with a Danish slug that
Google still reports (`/en/produkter/…`, `/en/services/klargoering-og-test`)
each redirect once to the right page. The sitemap was read on 8 December
with no errors; Google's own count differs from the 194 addresses the file
lists, which is Google's processing, not the file. No query with more than
a few impressions landed on two URLs.

**Four more held-out generations were on page one for their own names**
(rule 1, as on 2 December): the ThinkPad X1 Nano Gen 3, whose English page
had clicks while it carried `noindex`, the X1 Carbon Gen 9 and Gen 10, and
the P1 Gen 7. Each now has its "Hvad adskiller …" section, four points
taken from the specs already on the site (X1 Nano Gen 3: the newest
processor, 16 GB only, PCIe 4.0 against the Gen 1's 3.0, the same display;
X1 Carbon Gen 9: 16:10 against the Gen 6–8's 16:9, Thunderbolt 4 with HDMI
2.0, 11th generation with LPDDR4x, an SSD up to 2 TB; Gen 10: the most
display choices, 12th generation with LPDDR5, 8 to 32 GB, HDMI 2.1; P1 Gen
7: one LPCAMM2 module against two DDR5 sockets, Core Ultra up to 16 cores,
a lower graphics ceiling than the Gen 6, one USB-A). They are under
`returned` in `lib/model-index.json`, back in the sitemap, and the
keyword map's four "… brugt" rows point at them as primaries. 29
generations stay held out. Still to watch: the X1 Yoga Gen 7, T14 Gen 4,
E16 Gen 2, L14 Gen 3 and X13 Yoga Gen 3 and 4 showed for their names too,
less clearly; they come back the same way when the evidence holds.

**Waits on the owner, in Search Console:** URL Inspection and "request
indexing" for `/modeller/lenovo-thinkpad-x13-gen-2`, the four generations
above, and `/produkter/baerbare-computere` and `/produkter/skaerme`, which
still have no impressions at all while the English categories have some.

## IndexNow (9 December 2026)

The ai-seo run found that Bing, and through it ChatGPT's and Copilot's
search, learns about new pages only by crawling. IndexNow now tells it:
the key file is `public/9a71b33ebd776f9ee2da46633a8ac455.txt` (public by
design, it only proves the site owns the key), `lib/indexnow.ts` sends
every address in the sitemap, and the panel's SEO page has "Send alle
sider" under "Send sitet til Bing og IndexNow", which says IndexNow's own
answer in words. The post goes from Vercel, never from a work session,
whose network cannot reach `api.indexnow.org`. Press it after a change
that adds or returns pages, at most once a day. Google does not read
IndexNow; "request indexing" in Search Console stays the way there.

**Waits on the owner:** Bing Webmaster Tools, importing the property from
Search Console (it needs the owner's sign-in), and Brave's own
`search.brave.com/submit-url`, which Claude's web search reads.

## mak run — 12 December 2026

The owner asked for the SEO to be checked, made more professional and
updated, after a scare about falling visits. Read first: Search Console
through Windsor (the free plan reads the last 30 days) and Vercel's own
visit counts. As before, the figures stay out of this public file.

**Visits did not fall.** Google impressions kept rising through 9 December
and clicks held; visitors from Denmark and Norway and visitors from search
engines were steady. What looked like a drop was the end of two days, 7
and 8 December, of automated visits from Singapore and China: no referrer,
one page each, mostly the quote form. The form now holds what looks
automated (CLAUDE.md, Security).

**The run on a fresh build:** 202 sitemap pages, 0 failures. One H1 each,
canonical = the page and charset early on all of them, no skipped heading
level, every description within 920 px, no orphan page.

**Rule 5, the model titles carry the brand.** Search Console shows the
Danish model pages found for "lenovo thinkpad t480", "lenovo t480",
"lenovo thinkpad p16 gen 1", "lenovo p16 gen 2" and "lenovo thinkpad x13
gen 2", at positions around 6 to 12, while their titles began "Brugt
ThinkPad". The four with those searches now begin "Brugt Lenovo ThinkPad"
(553–562 px, 60 characters, measured); the P16 and X13 Gen 2 titles gave
up "specs" for the room, the T480 kept it ("lenovo t480 specs" is one of
its searches). The English titles stay: their searches name no brand.

**Rule 12, the used-equipment page.** Its graph asked for data erasure. The
page now says that the previous owner's files can be removed with a clean
Windows install, which the Windows installation page already offers; no new
claim.

**Left as they are, on purpose:**

- Five descriptions under 145 characters (the X1 Carbon, WD19, HP USB-C
  Dock G5, repair-or-replace and Windows 11 pages) are already at or near
  the 920 px limit, which is the binding one.
- The laptop category's title is 62 characters but 554 px.
- The H1 warnings on /, /kontakt and /flaadeloesninger: their titles carry
  the keyword; the front page's headline and the fleet page's header are
  the owner's design, and the contact page's local keyword waits on a CVR
  number and an address.
- The battery page's graph asks about a warranty on the battery. The site
  states no such fact, so it is a question for the owner, not a sentence.
- Two new topics the keyword map lists ("it til mindre virksomheder",
  "leasing eller køb af firmacomputere") are guides that would need new
  routes, which wait for the owner's yes.

**Checked and not a problem:** the half-Danish English addresses that still
take impressions (/en/produkter/…, /en/repairs/batteriskift) already answer
a single 301 to their English pages; the impressions are from before.

## Search Console, week of 6 December — read 14 December 2026

Rule 14, compared with the week before. The figures stay out of this public
file; the owner has them in the report.

- **Better on the whole.** Clicks and impressions rose, and the average
  position moved up a little. Denmark's share of the impressions fell,
  because the English guides keep drawing searches from other countries.
- **The English "HDD or SSD" guide** grew again and holds position 7, but
  its clicks barely moved. Its title and description were rewritten on
  12 December to answer "how to check if a drive is SSD or HDD" first;
  that change is too recent to read. Nothing more is changed before it can
  be.
- **The P16 Gen 2 pages** now take "refurbished" searches on the English
  page and the plain model searches on the Danish one. The "Brugt Lenovo
  ThinkPad" titles of 12 December are too recent to read.
- **Fell:** the English "computer keeps crashing" guide nearly vanished
  from the results, and the T480 and the English X13 Gen 2 and T16 Gen 1
  pages slipped a few places. No change is made on one week's movement.
- **Not in the results yet:** `/produkter/baerbare-computere`,
  `/produkter/skaerme`, `/modeller/lenovo-thinkpad-x13-gen-2` and the
  Danish slow-computer guide, `/vejledninger/langsom-computer`. Google
  answers "langsom pc" with the English guide, far down, and "thinkpad x13
  gen 2" with the X13 Yoga Gen 2 page, which is the wrong machine: both say
  the Danish pages are not in its index. The cure is "request indexing" in
  Search Console, which only the owner can do; the pages themselves need
  no change (rule 1: one page per intent, and these exist).
- **Two addresses for one search:** only the brand, a Danish and English
  pair of the same model (hreflang), and "refurbished tablets" on both
  tablet categories, which are held out of the index on purpose. None is
  cannibalisation.
- **Changed this week:** nothing on the pages. The evidence asks for
  indexing, not for new words.

## The laptop and monitor categories — 16 December 2026

Requested for indexing by the owner on 16 December. URL inspection showed
`/produkter/skaerme` already in Google's index (crawled 14 December, the
canonical Google chose is the page itself), so the problem is ranking, not
indexing: the note of the 14th above read the missing impressions as an
index problem, and for this page that was wrong. Changed (rules 4, 5, 9,
10, 11):

- **"laptops" beside "bærbare computere"** in the laptop category's title
  and lead. Search Console sent "brugte laptops" to `/modeller`, never to
  the category; the keyword map has given that phrase to the category
  since October. `/modeller` now links to the category with the anchor
  "brugte laptops".
- **The lead under the heading** (the category's tagline, then the count
  of the list on a wide screen) gains the searched words: "erhvervsbærbare
  og laptops" on the laptop page; "computerskærme" and the 22 to 27 inch
  range on the monitor page. A first attempt went into `categoryLead()` in
  `lib/category-copy.ts`, which no page renders; it was put back the same
  day.
- **One more question on the monitor page,** the size (22, 24 or 27
  inch), answered from the page's own range without a claim about any
  model.
- **Links into the monitor category from the pages where monitors come
  up:** the dock category, the three-lines guide (docks), standardising
  company computers, total cost of ownership and the used-laptop
  checklist, each with its own anchor. The monitor page in turn links to
  docks, standardising, desks for new staff and the fleet page. Pages
  linking to it went from 9 to 13, distinct anchors from 3 to 8.
- **English monitors:** the searches that reach it ask for business and
  enterprise monitors, so the title is "Refurbished business monitors"
  and "business monitors refurbished" is its primary in the keyword map.

Read again at the weekly reading of 21 December; a category on a young
domain moves slowly, and links from other sites weigh more than anything
on the page.

## Search Console, week of 13 December — read 21 December 2026

Rule 14, compared with the week before. The figures stay out of this public
file; the owner has them in the report.

- **Worse on the whole.** Clicks, impressions and the click rate fell, and
  the average position slipped a little, most of it on 18 and 19 December.
  The fall is in the English guides read from other countries, above all
  "HDD or SSD"; Denmark's impressions held almost level, so its share
  rose. No page is changed for a week's dip that is mostly outside Denmark.
- **Now in the results:** `/produkter/skaerme` (the "brugte skærme",
  "brugt skærm", "brugte computerskærme" and "brugt monitor" searches,
  around position 25), `/produkter/baerbare-computere`,
  `/modeller/lenovo-thinkpad-x13-gen-2` and the Danish slow-computer
  guide. The note of 14 December read their absence as an indexing
  problem; the work of 16 December and the owner's indexing requests have
  them showing. Read the categories again in two weeks.
- **"langsom pc" and "langsom computer"** reach both the English guide
  (higher) and the Danish one (around position 80). Same intent in two
  languages is the hreflang pair, not cannibalisation (rule 1). The Danish
  title already opens with "Langsom computer"; its description now says
  "Langsom computer eller pc?" (rule 5, measured: 146 characters, 898 px),
  and "langsom pc" is in the keyword map as a secondary of the guide.
- **New searches without a page, left alone:** "computervogn" (a product
  Kestro does not sell, rule 2), "x1 carbon" and "thinkpad x1 carbon"
  without a generation, which land on the Gen 9 and Gen 10 pages. A series
  page for X1 Carbon would be a new route and needs the owner's yes; one
  week's handful of impressions is not the evidence for it.
- **Two addresses for one search:** the brand, Danish and English pairs of
  one model or guide (hreflang), and generic "arbejdsstationer" spread over
  three category pages far down. None is cannibalisation.
- **Old mixed addresses** (`/en/modeller/…`, `/en/produkter/gaming`) still
  draw a few impressions; each answers with one 301 to its English address,
  so they drain by themselves.

## SEO bug hunt — 22 December 2026

Asked for by the owner with Search Console's "Generative AI features"
report on screen. `mak run` on a fresh build, a technical sweep of every
sitemap page and of every address Search Console showed in the last 30
days, and the 30 days' queries by page and country.

**Clean:** no rule broken outright. Every one of the 202 sitemap pages
answers 200 with its own canonical, the right `lang`, hreflang to its pair
and back with an x-default, and JSON-LD that parses; no page publishes a
`Product`. Every old address Search Console still shows (`/en/modeller/…`,
`/en/produkter/gaming`, the half-translated `/en/repairs/…` and
`/en/services/…`) answers one 301 to its page; a trailing slash is one 308;
unknown pages answer 404; `kestro.dk` is a 308 to `www`.

**Fixed:**

- **Danish searchers got the English monitor page.** In Denmark
  "refurbished monitor" reached `/en/products/monitors` and never
  `/produkter/skaerme`, whose title and description did not say
  "refurbished", though the keyword map gives the page "refurbished skærme
  erhverv". The Danish title is now "Brugte skærme – refurbished, 22 til 27
  tommer | Kestro" (54 characters, 488 px), the description opens "Brugte
  og refurbished kontorskærme" (147 characters, 917 px), and "refurbished
  monitor" is in the keyword map as the page's secondary.
- **The vercel.app copies of the site were indexable.** The aliases Vercel
  gives a production deploy serve every page, and only preview deploys are
  marked noindex. They now send `X-Robots-Tag: noindex`
  (`next.config.mjs`), and `attack.mjs` checks both that and that
  `www.kestro.dk` stays indexable.
- **The battery page's knowledge graph no longer asks about a warranty**:
  the owner chose no warranty section, so the node was a question with an
  answer.

**Accepted, as before:** five descriptions under 145 characters that sit
at the 920 px limit, and the H1s on /, /kontakt and two guides (owner's
design, a local keyword that waits on an address).

**Waits on the owner, in Search Console:**

- The tablet categories have carried noindex since 25 November and still
  draw a few impressions: Google has not crawled them again. URL
  inspection, then "Request indexing", on `/produkter/tablets` and
  `/en/products/tablets` lets it see the noindex.
- The Product snippets report may still list the model pages from before
  they stopped publishing `Product`; "Validate fix" there clears it.
- The "Generative AI features" report shows the English "HDD or SSD" guide
  as nearly all of the site's appearances in AI answers. Nothing to fix:
  a cited answer gets few clicks by nature, and the guide already answers
  first.

## Wrong-page searches, 30 days to 21 December — 23 December 2026

The 30 days of Search Console queries read page by page (rules 1, 4, 5, 9).

- **Eight held-out generations are back in the index.** Held out since
  25 November, they were still on Google's page one for their own names
  through the month: X1 Yoga Gen 7, X13 Yoga Gen 4, X13 Yoga Gen 3 (the
  English page), T14 Gen 4, L14 Gen 3, E14 Gen 5, E16 Gen 2 and P16s Gen 2,
  each around position 8 to 9, while the line's lead page drew next to
  nothing for those names. Each already had its difference from the line
  written on the page (the `generation` block of 2 December), which is the
  rule's condition, so they leave `heldOut` for `returned` in
  `lib/model-index.json`, as six did on 2 and 9 December. The rest stay out:
  T14s Gen 2, X1 Yoga Gen 8 and T16 Gen 3 sit on page two.
- **"thinkpad x13 gen 4" reached the X13 Yoga Gen 4 page,** the 2-in-1,
  and the X13 Gen 4 page drew no impressions at all. The two pages did not
  link to each other. A model page now links to the same generation in its
  line's other series at the same size (X13 Gen 4 and X13 Yoga Gen 4, T14
  Gen 4 and T14s Gen 4, P16 Gen 2 and P16s Gen 2) by its full name, after
  its own siblings.
- **The desktop category** draws "brugt stationær pc", "brugt pc
  stationær", "brugt stationær" and "refurbished stationær pc", the
  largest searches to the page, around position 30 to 55. Its title said
  "computere" and named OptiPlex and EliteDesk, which are the children's
  words (rule 4). It is now "Brugte stationære computere og pc'er til
  erhverv | Kestro" (57 characters, 501 px), and the description opens
  with "Brugt stationær pc eller workstation" (158 characters, 920 px).
  "brugt stationær pc" is in the keyword map.
- **Left alone:** "x1 carbon" without a generation lands on the Gen 9 and
  Gen 10 pages far down; the line page is the Gen 6–8, and a page for the
  whole series would be a new route. "dansk tastatur" splits between the
  guide and the service at position 40 to 50, two intents, too few to act on.

**For the owner, in Search Console:** inspect
`/modeller/lenovo-thinkpad-x13-gen-4`. If Google shows another page as its
canonical, or the page as not indexed, request indexing once the links of
today are live.

## Google's own index, inspected — 23 December 2026

Windsor's Search Console connector can run Google's URL inspection and list
the sitemaps, read-only, so the index is now checked here rather than by
hand. What Google said that day:

- **The sitemap** is read, with no errors or warnings; Google last fetched
  it on 22 December.
- **Category and hub pages are crawled about weekly:** the front page on
  21 December, the laptop and monitor categories on 17 December, `/modeller`
  on 16 December. Their server HTML links every model (59 on the laptop
  category, 33 on `/modeller`), so this is not a site fault.
- **Model pages are crawled rarely.** The T14 and L14 line pages were last
  read on 7 September, the X1 Carbon line page on 2 November, the
  generations on 17 and 18 November. Google still reads them as they were
  then, with the old `Product` markup and its "offers, review or
  aggregateRating" error, which clears when each is crawled again.
- **Two line pages Google has not read:** `/modeller/lenovo-thinkpad-x13-gen-4`
  is "unknown to Google", `/modeller/lenovo-thinkpad-e16-gen-1` "discovered,
  currently not indexed". The links to them from the X13 Yoga Gen 4 and
  E16 Gen 2 pages (23 December) give Google one more path.
- **The tablet categories** were crawled on 18 December and are now
  "excluded by noindex", as intended; their impressions stop by themselves.
- **Request indexing has no API** (Google's Indexing API takes only job and
  livestream pages), so it is the one thing that stays in the Search
  Console UI. The weekly reading now runs these inspections itself.

## Directories — 17 December 2026

The list of directories and listings, the listing kit and a tracker are in
`docs/seo-directories.md`. The Danish directories copy the CVR register, so
Kestro appears in none of them until it has a CVR number; Google Business
Profile, Bing Places, Apple Business Connect, Trustpilot and Crunchbase do
not wait for it.

## Bing Webmaster Tools — 18 December 2026

`https://www.kestro.dk/` is verified in Bing Webmaster Tools. The import
from Search Console failed ("Site addition unsuccessful"), so the owner
added the site by hand, and Bing's token went on the site in two places:
the `msvalidate.01` tag on every page (`BING_SITE_VERIFICATION` in
`app/[lang]/layout.tsx`) and `public/BingSiteAuth.xml`. Both were read on
the live deployment before the owner pressed Verify, and it passed.

The address without `www` is not needed: it redirects to the one above.
The sitemap goes in under Sitemaps (`https://www.kestro.dk/sitemap.xml`).
IndexNow already sends Bing the changed pages every morning; Bing's own
reports will now show whether it takes them.

Bing finds the sitemap without that step: the live `robots.txt` ends with
`Sitemap: https://www.kestro.dk/sitemap.xml` (read 18 December 2026), and
Bingbot reads it. Submitting it by hand only puts it in Bing's Sitemaps
report sooner. It cannot be done from here: Bing's API takes the owner's
key in the address, which the session's credential form cannot carry, and
a key is never pasted into the chat.

The owner submitted it anyway the same morning: Bing read it the same day,
202 addresses discovered, no errors or warnings, which is every `<loc>` in
the live sitemap (counted 18 December 2026).

**Waits on the owner, optional:** Brave's `search.brave.com/submit-url`.

## Two articles for the workplace topic — 24 December 2026

The owner asked for new content wherever the site needs it. Four weeks of
Search Console (24 November to 22 December) and the site's own structure
pointed to one gap: the topic "Arbejdspladsen" (monitors, docks and what
turns a machine into a workplace) existed in `lib/guides.ts` with no
article, while `/produkter/dockingstationer` stood around position 70–80
for its own searches ("docking station", "dockingstation", "dock til
bærbar") and the map had held "dobbeltskærm opsætning kontor" since 25
November "until a real guide exists".

| Article                                  | Primary keyword                              | English                                  |
| ---------------------------------------- | -------------------------------------------- | ---------------------------------------- |
| `/vejledninger/vaelg-dockingstation`     | hvilken dockingstation passer til min bærbar | `/en/knowledge/choose-a-docking-station` |
| `/vejledninger/dobbeltskaerm-opsaetning` | dobbeltskærm opsætning kontor                | `/en/knowledge/dual-monitor-setup`       |

- **Rule 1 and 3.** Both are informational and sit in the guide tree. The
  commercial "dockingstation til bærbar" and "usb-c dock til flere skærme"
  stay on the category, which the dock article links to first. A Danish
  results page for the two new keywords is still to be read.
- **Rule 5.** Titles 55–61 characters (483–541 px) and descriptions
  145–148 (903–920 px), both languages, measured with `measure.mjs`.
- **Never invented.** Three new registry entries, read on 24 December 2026:
  Dell's WD19 user guide (power delivered to the machine, 90 W with the
  130 W supply, 130 W to Dell machines with the 180 W; two monitors at up
  to Full HD/60 Hz on HBR2 and 2560 × 1440/60 Hz on HBR3; HDMI and the rear USB-C
  video port shared; the Windows steps) and the T480 PSREF sheet (video
  over HDMI and USB-C, three independent displays). HP's QuickSpecs server
  failed at its end, so the G5 says only what its model page says.
- **Rule 9.** In from the dock category (first link, which had pointed the
  anchor "Hvilken dock passer til hvilket mærke?" at the brand comparison),
  the monitor category, the brand comparison and the standardisation
  article; out to the dock and monitor categories, the three dock model
  pages, a monitor model page, the workplace service and `/tilbud`.
- **Rule 12.** A knowledge graph for each in `docs/seo-knowledge-graph.json`.
- **Picture.** The dock article carries the WD19 rear-port photograph the
  model page already licenses (`docs/media-licenses.md`). The monitor guide
  has none: no real photograph of two monitors on a desk exists here.
- **The SSD page was left alone.** `/en/knowledge/hdd-or-ssd` had 1,489
  impressions and one click at position 9 in the same weeks, most from
  outside Denmark. Its opening paragraph already gives the answer Google
  shows on the results page, so the low clicks are no gap in the page.

### A third article: mini PC or desktop — same day

Asked to continue, the next gap in the same data: "brugt stationær pc"
and its variants gave about 150 impressions in the four weeks at position
30–55 on `/produkter/stationaere-computere`, whose title had been changed
the day before (23 December) and was left alone to be read. What the page
lacked was links: 9 pages linked to it with 5 anchors, and 6 to
`/produkter/mini-pc` with 3, the fewest of all categories, and the mini
PC page had no article links at all.

- **`/vejledninger/mini-pc-eller-stationaer`** (`/en/knowledge/mini-pc-or-desktop`,
  primary "mini pc eller stationær"): tower, small form factor and mini PC
  side by side, room to expand, monitors and ports, noise and mounting,
  and what belongs in the quote. Title 57/59 characters, description
  149/145 (910/904 px). Facts from the three desktop model pages and
  Dell's OptiPlex 5060 sheet in the registry; Lenovo's PSREF no longer
  lists the M720q, so nothing is cited for it beyond its model page.
- **Links in:** the desktop category (first), the mini PC category (a new
  list: this article, the two-monitor guide and the monitors), the
  monitor category ("Mini-pc'er, der sidder bag skærmen"), the TCO and
  standardisation articles (desktops), and the two-monitor guide, which
  now says a desktop usually has the outputs itself.


## Search Console, week of 18 December — read 26 December 2026

Rule 14, compared with the week before. The figures stay out of this public
file; the owner has them in the report.

- **Lower on the whole, and mostly the season.** It is Christmas week.
  Denmark's impressions fell by about a fifth and its clicks a little;
  abroad fell further, nearly all of it the English "HDD or SSD" guide
  slipping about two places (still the page seen most, almost all of it
  outside Denmark). The model pages and the Danish guides kept their
  positions on fewer searches. No page is changed for a holiday week.
- **Denmark's average position looks worse for a good reason.** Denmark
  now sees the site on more searches far down: "reparation af ekstern
  harddisk" and its spellings on `/reparation` (around 40–65), "langsom
  computer" on the Danish slow-computer guide (around 80),
  `/flaadeloesninger` and `/saelg-til-os` (40–70). New impressions deep in
  the results pull the average down; no place was lost.
- **"Reparation af ekstern harddisk"** (four spellings, the repair search
  seen most this week) lands on `/reparation`, which offers no such
  service. Rule 1 gives the intent a page of its own only if Kestro
  repairs external drives or recovers data, and that is the owner's to
  say. Until then nothing is added: no page without a real answer.
- **"langsom pc" and "langsom computer"** still reach the English guide
  higher than the Danish one. As on 21 December, the pair is hreflang, not
  cannibalisation. Read it again in two weeks.
- **Old English addresses with Danish slugs**
  (`/en/repairs/tastaturskift-og-nordisk-layout`,
  `/en/knowledge/opgrader-ram-i-baerbar`) still appear. Both answer 301 to
  their English addresses; Google drops them by itself.
- **The three articles of 24 December** are in the live sitemap and not in
  the results yet: two days is too early.
- **Irrelevant:** "stationære rotorknusere" on the desktop category.
- **Changed this week:** nothing on the pages.

## Search Console, week of 20 December — read 28 December 2026

Rule 14, the seven days to 26 December against the seven before. The
figures stay out of this public file; the owner has them in the report.

- **Lower again, and still the season.** Christmas week: fewer searches
  everywhere, and the average position fell because the English "HDD or
  SSD" guide, still the page seen most, was shown less. Denmark's share of
  the impressions rose; its clicks held.
- **New this week.** The dock article of 24 December already answers
  "docking station specs" near the top in English, and the Danish dock and
  dual-screen guides appear for their own searches. "thinkpad t14s gen 3
  32gb" and "sælg brugte bærbare fra virksomhed" are new on the model and
  sell pages, both around the bottom of page one or the top of page two.
- **Changed (rule 5, descriptions only, measured with `measure.mjs`).**
  The T14s Gen 3 page's description now names the 8–32 GB of soldered RAM
  its own specification states (Danish 151 characters, English 145, both
  under 920 px). The sell page's description names the laptops the page
  already buys ("bærbare", 145 characters). Titles, headings and words on
  the pages are unchanged.
- **The index (URL inspection).** The external hard drive page of 26
  December was crawled and indexed on 28 December. The generation pages
  returned on 23 December are indexed and crawled since, except the P16s
  Gen 2, last crawled on 22 December while it still said noindex. The E16
  Gen 1, the line's lead page, is still unknown to Google. Pages crawled
  after the Product markup change carry no Product snippet error; those
  last crawled in September and November (T14, L14, X1 Yoga Gen 7, X13
  Yoga Gen 4, L14 Gen 3) still show the old one until Google comes back.
  The sitemap was read on 28 December without errors.
- **Watched, not changed.** "langsom pc" and "langsom computer" still find
  the English guide far above the Danish one (hreflang pair; the Danish
  page was last crawled on 16 December); the X1 Carbon searches split
  between Gen 9 and Gen 10, as on 23 December; the held-out T14s Gen 2
  appeared once on page one for its name, not enough to return it.
- **Irrelevant:** "stationære rotorknusere" on the desktop category again.

## A repair page for external hard drives — 26 December 2026

The week's reading found "reparation af ekstern harddisk" and three other
spellings landing on `/reparation`, which named no such service. The owner
confirmed the same day that Kestro repairs external drives and rescues
their data, so the intent got its own page (rule 1):
`/reparation/ekstern-harddisk`, English `/repairs/external-hard-drive`.

- **Rules 5 and 8.** Title "Reparation af ekstern harddisk og redning af
  data | Kestro" (58 characters, 513 px), English 51 and 448 px;
  descriptions 146 characters, 843 and 850 px; the H1 is the primary
  keyword; the address is the repair prefix and the keyword, set once.
- **Rule 11, a repair page's structure.** The answer first (where the
  fault is found, and that the price and an honest answer come before the
  work), what we do, what we need, two short lists for before the drive is
  handed in (a drive that clicks; a drive the computer cannot see), and
  the questions people ask (a clicking drive, Windows asking to format it,
  the price, private customers).
- **Nothing promised.** No price, no time, no rate of success, and no
  claim that data can always be saved: the page says the answer comes
  after the drive has been looked at.
- **Rule 12.** Its knowledge graph is in `docs/seo-knowledge-graph.json`,
  covered 100%.
- **Rule 9.** The hub lists it under "Hardware og tastatur"; the
  troubleshooting and data-migration pages link to it, and it links to
  them, the memory and SSD page and spare parts.
- **Dates.** The repair template is dated as one route in
  `lib/page-dates.json`, so this page carries its own (`dates` in
  `lib/repairs.ts`), shown, published in its schema and given as its
  sitemap lastmod. The commit carries `Page-Dates: skip`, so the other
  repair pages, whose words did not change, keep theirs.
- **Waits on the owner:** "Request indexing" for the page in Search
  Console. The morning job sends it to IndexNow by itself.
