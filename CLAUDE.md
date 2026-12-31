# kestro.dk

Danish/Norwegian B2B reseller of refurbished business IT. Next 15 App Router,
TypeScript strict, Tailwind, bilingual (`da` default, `en` under `/en`),
deployed on Vercel.

`npm run verify` is the gate: content checks, then `next build`, then a real
browser over every template measuring contrast, overflow and motion. Nothing
ships without it passing.

---

## Skills beside mak and atelier

Installed 9 December 2026 at the owner's request, each as published, with
its licence. Use them whenever the work is theirs. To update one, copy the
newer published version over it; do not edit them here.

- **`frontend-design`** (Anthropic, github.com/anthropics/skills): colour,
  type, spacing and layout choices, together with `atelier`. Its list of
  generated-page tells is measured by atelier's `scripts/tells.mjs`.
- **`copywriting`** (Corey Haines, github.com/coreyhaines31/marketingskills,
  2.4.1, MIT): any headline, lead, button label or section text, Danish and
  English. Where it differs from this file, this file wins: its social-proof,
  statistics, testimonial and guarantee sections wait until Kestro has
  something real to show.
- **The rest of that repository** (52 skills, same licence, installed 9
  December 2026 at the owner's request): `seo-audit`, `ai-seo`, `schema`,
  `site-architecture`, `cro`, `copy-editing`, `analytics`,
  `conversion-tracking` and the others. The SEO ones work under `mak`, never
  over it: the owner's method decides. None of them is a reason to invent a
  number, a response time, a customer or a review.
- **Anthropic's other published skills** (`algorithmic-art`,
  `doc-coauthoring`, `internal-comms`, `mcp-builder`, `slack-gif-creator`,
  `web-artifacts-builder`, Apache 2.0). Left out on purpose:
  `brand-guidelines` (Anthropic's own colours and type, wrong for Kestro),
  `academy-guide` and `discernment-nudge` (they change how every reply ends,
  not the site).
- **`webapp-testing`** (Anthropic): a change checked in a real browser. Its
  scripts are Python: install `playwright==1.63.0` (the browser in
  `/opt/pw-browsers` is that version's) in a virtual environment outside the
  repository, set `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`, start the
  server with `-H localhost` (with `127.0.0.1` the rewrite to `/da` loops)
  and with `exec`, so the helper stops the server it started.
  `.claude/skills/atelier/scripts/webapp_check.py` is the run over every
  template.
- **Remotion** (the 14 `remotion-*` skills, `remotion-best-practices` the
  router; remotion-dev/remotion `packages/skills`, 4.0.549, installed 9
  December 2026): making a video with React, for the site or social media.
  Remotion's own licence (`remotion-best-practices/LICENSE.md`) is free for
  individuals and small companies and asks a company licence of larger
  ones: read it before a video is rendered for Kestro.
- **Impeccable** (pbakaus/impeccable 4.13.21, Apache 2.0, installed 28
  December 2026 at the owner's request: a visitor's-eye design review):
  `critique`, `audit`, `polish`, `layout`, `typeset` and the other
  playbooks in `.claude/skills/impeccable/reference/`. Its launcher
  (`scripts/impeccable`) downloads a platform engine binary on first use;
  it is not run here, and the skill's own "launcher unavailable" path (read
  the playbooks, `reference/critique-rubric.md`, `reference/craft-floor.md`)
  is how it is used. Its hooks are not installed. Where its taste differs
  from this file, this file wins, as with `frontend-design`.
- **Design engineering skills** (installed 28 December 2026 at the
  owner's request, each MIT, with its LICENSE and a NOTICE of the commit
  it was copied from): Vercel's `web-design-guidelines`
  (vercel-labs/agent-skills, the Web Interface Guidelines pinned by
  checksum); Emil Kowalski's `emil-design-eng`, `apple-design`,
  `break-ui`, `fix-layout-shift` and `improve-animations`
  (emilkowalski/skill); Julien Thibeaut's `baseline-ui`, `improve-ui`,
  `fixing-accessibility` and `fixing-motion-performance` (ibelick/skills).
  They audit; this file decides. `baseline-ui`'s stack rules (`motion`,
  `cn`, Base UI) and the guidelines' Title Case are not this site's, and
  a page here does not change its type scale, letter-spacing or
  components because a skill prefers another.
- **ECC** (affaan-m/ECC 2.2.3, MIT, installed 9 December 2026 with
  `npx ecc-universal install --guided`): the `ecc@ecc` plugin in project
  scope (`.claude/settings.json`), so its agents, skills and commands load
  in every session as `ecc:…`. **Its hooks are off** (`ECC_HOOKS_ENABLED`
  in the same file's `env`): even the minimal profile can deny or change
  edits and commands and runs `claude -p` on the conversation; the standard
  one refuses the first edit of every file (GateGuard), reformats every
  edited file with Prettier at each turn end and blocks config edits. This
  project's gate is `npm run verify`. Turn them on only by the owner's
  choice, and with a profile, never by removing the switch.

---

## SEO is part of every change, not a pass afterwards

This is a standing rule, not a task. Any change that touches a page, a
component that renders text, or a route obeys the list below. It is cheaper to
write it right than to have an audit find it.

**Use the `mak` skill (`.claude/skills/mak/`, "مک") for any keyword, title,
description, H1, category or new-page decision.** It holds the owner's SEO
method, taught lesson by lesson from their course:

- one page per search intent, with the results page deciding;
- categories cut the way buyers search;
- the blog tree kept apart from the product tree;
- per-page keyword research that leaves children's keywords alone;
- a measured title, description, URL and H1 for every page;
- URLs set once and never moved;
- internal links with varied anchors;
- a content structure and a knowledge graph per page;
- Search Console read from launch.

"Run mak" (`mak run`) applies all of it to the site; what the course did not
cover is in the skill's `references/beyond-course.md`.

It also carries the scripts that audit the live site against those rules.
`docs/seo-playbook.md` records where the site stands against them. When a
lesson is added, the keyword map (`docs/seo-keyword-map.md` / `.csv`) and the
playbook are checked against it in the same change.

### Structure

- **One `<h1>` per page.** Enforced in `scripts/verify/checks.mjs`.
- **No heading level skipped.** Same place.
- **Every page gets a `<title>`, a description and a canonical.** Same place.
- **A question the reader would type is a heading, not text.** An FAQ's
  question lives in an `<h3>` _inside_ the `<summary>`. Bare text in a
  `<summary>` is a control, not a heading, and an audit reading the outline
  finds nothing — which is exactly what happened and is why this is written
  down.

### Writing

- **Answer first.** The opening paragraph of a page answers the question the
  page is for, in two or three sentences, with the numbers in it. Context
  comes after. A reader skimming and a model quoting both take the first
  paragraph.
- **Concrete over vague.** A percentage, a date, a command, a threshold. If
  there is a real number, use it.
- **Never invent one.** No made-up statistics, prices, delivery times,
  response times, customers, case studies or guarantees. If the number is not
  known, the sentence does not get a number.
- **Never fabricate a source.** Citations come from the closed registry in
  `lib/sources.ts` — six verified entries, each with publisher, URL, publish
  date, access date and the claim it supports. A page cites one only where it
  genuinely leans on it. `FactNote` states the fact in the source's own words
  and links the primary document; `SourceList` lists them.
- **Say it once.** A notice — pre-launch, not an order, not our price, no
  stock — appears once per page, where it matters. /priser said "these are
  not our prices" five times and a model page's price box three times; that,
  more than any one sentence, is what made the site read like a newspaper.
- **A card is a title and one sentence; a step is a title and one or two.**
  Detail lives on the page the card links to. A section is a heading and at
  most a two-sentence lead.
- **No claims about demand.** "The model we are asked about most" is a
  customer statistic, and a project that is not trading yet has none.
- **No universal claims about refurbished hardware,** and no claim that every
  device has been tested unless Kestro can actually guarantee it.
- **Prices: Kestro has no selling prices yet.** The one exception is the
  owner's dated budget references (`lib/pricing.ts`: external retail prices,
  their source and the day they were read), shown on /priser and the model
  pages they belong to, each labelled as not Kestro's price. Do not add any
  other figure, and do not present one of these as Kestro's.

### Machine readability

- **A visible "Opdateret" date means the words changed.** It comes from git
  (`scripts/build/page-dates.mjs`). A commit that only changes how pages look
  carries a `Page-Dates: skip` trailer, so a styling pass does not stamp the
  whole site with today; pushed commits go in
  `scripts/build/page-dates-skip.txt`. Content means what the page says —
  its text, facts and answers — not its interface: a heading restyled, a
  section moved, a "write to us" link or a button label is not an update.
- **Dates a person reads, never the ISO string.** `formatDate(iso, lang)` in
  `lib/i18n.ts`. A raw `2026-09-02` on a customer-facing page is a tell, and
  it shipped twice before this line existed.
- **Legal links carry their registered relations** — `rel="privacy-policy"`
  and `rel="terms-of-service"` in `lib/nav.ts`. The Danish URLs contain
  neither English word, and auditors look for them. Do not "fix" this by
  renaming the routes: that breaks canonicals, hreflang and the sitemap.
  The rel alone did not satisfy the AITDK audit, so the Danish footer also
  links the real English versions ("På engelsk: Privacy policy · Terms of
  sale" in `components/Footer.tsx`). Keep that line.
- **The share card is per language** (6 December 2026): `/opengraph-image`
  for Danish, `/opengraph-image/en` for English (`lib/og-card.tsx`, its words
  in `lib/og-copy.ts`), each with `og:image:alt` and `twitter:image:alt` from
  `metaFor()`. The English pages shared the Danish card until then.
- **IndexNow** (9 December 2026): the panel's SEO page sends every sitemap
  address to Bing and the other IndexNow engines (`lib/indexnow.ts`, key
  file `public/9a71b33ebd776f9ee2da46633a8ac455.txt`). The key is public
  by design; do not rename the file without changing `INDEXNOW_KEY`.
  Since 15 December 2026 (the owner: why does the site wait for somebody
  to press it) the morning jobs send by themselves from 05:00, on the live
  site only (`VERCEL_ENV=production`): every address the first time, then
  the addresses whose words changed after the last day sent
  (`indexNowBatch`). The SEO page says when it last went. Google reads no
  IndexNow, and its "Request indexing" has no API: that one stays the
  owner's, in Search Console.
- **Bing Webmaster Tools** (18 December 2026): the owner added
  www.kestro.dk by hand (the Search Console import failed). Its token is
  `BING_SITE_VERIFICATION` in `app/[lang]/layout.tsx` (the `msvalidate.01`
  tag; `NEXT_PUBLIC_BING_SITE_VERIFICATION` overrides it) and
  `public/BingSiteAuth.xml`. Remove neither: Bing re-checks ownership.
- **Preserve canonical, hreflang, sitemap and the internal link structure.**
  A new route goes into `app/sitemap.ts` in the same change that creates it.
- `lib/routes.ts` and `next.config.mjs` must agree on every English path —
  the content gate fails the build if they drift.

### Accessibility, because it is scored with SEO

- **Text colour: nothing below `text-paper/65`.** White at 40% on the site's
  navy is 3.81:1 and at 30% it is 2.9:1, both under the 4.5 body text needs;
  /55 passed AA but a review on a phone called the small grey text under the
  cards hard to read, so the floor went up. The content gate fails the build
  on anything fainter. On the light sections, text is `text-ink-600` or
  darker — ink-500 on `#F3F4F6` is 4.4:1. `aria-hidden`
  decoration is exempt — a "/" between two crumbs is not text anybody reads,
  and forcing it up makes a separator louder than the words it separates.
- **Every tap target is at least 44px.** Bare text links in navigation need
  `min-h-[44px] inline-flex items-center`.
- **A `<div>` inside a `<dl>` may contain only `<dt>` and `<dd>`.** Icons and
  marks go inside the `<dt>`.
- Every image has an `alt`, and the artwork matches what the alt says. If the
  picture changes, the alt changes with it — or the picture is wrong.

---

## Security

The admin panel is the only thing on this site worth attacking, and what is
behind it is every enquiry: names, companies, addresses, phone numbers, message
bodies.

- **Three gates, and a change may not remove one.** `middleware.ts` before the
  router chooses anything; `requireAdmin()` at the top of every page under
  `/admin` and a session check at the top of every `/api/admin` handler;
  `adminOnly()` as the **first statement** of every function in `lib/db.ts` that
  reads an enquiry or a visitor figure. The third is the one that survives a
  page somebody forgets to gate.
- **A layout is not a boundary.** `RSC: 1` with a `Next-Router-State-Tree`
  renders one segment and skips every layout above it. That was a live
  unauthenticated read of the whole inbox. Never put a control in a layout.
- **`npm run verify` attacks the build it just made.**
  `scripts/security/attack.mjs` runs after the browser checks and fails the
  gate with them. Add a case when you add a surface; never relax one to make it
  pass. The count is not written down here on purpose — it only goes up, and a
  number in a document is a thing that goes stale the first time somebody does
  the right thing.
- **The enquiry form holds what looks automated** (12 December 2026, after
  two days of automated visits to the quote form): besides the same-site
  check, the hidden trap field and the per-instance map, a limit every
  instance shares (`enquiryAttemptAllowed()` in `lib/db.ts`: five tries in
  ten minutes and twenty a day from one address, five a day for one
  email, counted as salted daily hashes and kept a day), and
  `lib/enquiry-guard.ts`: sent within one and a half seconds of the form
  appearing (three until 12 December 2026, when it caught autofill and a
  pasted message), more than two links, or a link for a name. Such a message is never
  dropped: it is saved straight to the archive with the reasons as its
  internal note, mailed to nobody, and answered like any other. Only the
  trap field drops a message outright.
- **A new POST endpoint gets `crossSitePost()`** from `lib/same-site.ts` unless
  there is a reason it must accept a cross-origin post.
- **`npm audit` is at zero and stays there.** `postcss` is pinned past Next's
  own via `overrides` so it does not need a second major upgrade to be clean.

## The panel's shape

Since 11 December 2026 (the owner: "very crowded"; Beskeder and
Medarbejdere "alone at the top, easy to walk into", the rest that is
needed "gathered in one group that folds away") the sidebar is two doors
and one drawer: Beskeder and Medarbejdere a step larger on top, then
Administration (Oversigt, Trafik, Google & SEO, Team, System) in a
`<details>` that is folded unless the page open lives in it. On a phone
the bar is the two doors and Menu, whose sheet lists everything. Opfølgning
and Kontakter are views of the inbox, opened from its header and an
enquiry, and light Beskeder. The staff page's views are two parts, Daglig
drift (Personale, Vagtplan, Anmodninger, Beskeder) and Administration
(Afdelinger, Stempelure, Løn-eksport): the owner asked for "admin and the
employees". The content and media browsers and the campaign-link builder
went (git history has them; `attack.mjs` keeps their addresses shut). The
overview says nothing about the machinery while it works: one notice above
the work when the database or mail fails. A new page goes in the drawer
only if the owner will open it every week; otherwise it hangs off the
page it belongs to.

What the privacy policy promises a customer, the inbox can do (11 December
2026): correct an enquiry's name, company, email or phone ("Ret
kontaktoplysninger", logged as "Kontakt rettet"), hand over everything
kept from one address as one file (the contact page's "Hent kontaktens
data", `/api/admin/contact-export`), and delete one enquiry or the whole
contact for good after a confirming tick. Search finds a phone number
however it is typed and the internal note. A reply follows the language
of the page the customer wrote from, or of the message's own words when
they are English (`lib/admin-reply.ts`, which has no imports so the
verification loads it as it is); the reply form can change it.

## Accounts, roles and the sales tools (14 December 2026)

The owner asked for the panel to be "as professional as possible": a
review of 100 faults and 10 missing features, all built.

- **Every person has an account** (`lib/admin-accounts.ts`): email,
  password (scrypt, at least 12 characters), an authenticator code (TOTP,
  RFC 6238, secret sealed with AES-256-GCM under `ADMIN_TOTP_KEY`, else a
  key derived from `ADMIN_PASSWORD`), and a role: Ejer (accounts, backup,
  delete for good), Kontor (every change), Kun læse (reads, changes
  nothing). A session is a row (`admin_sessions`, the cookie carries its
  random id and role, signed): out after 30 minutes unused and 12 hours in
  all, ended by "Log ud" for every copy of the cookie, by a role change or
  deactivation at once. Five wrong passwords lock an account; a used code
  cannot be used twice. Invitations and reset links are one-time tokens
  (seven days, 30 minutes) sent by mail, or shown once in the panel for
  two minutes when mail fails. `/admin/konti` (off System) holds one's own
  account, the accounts and the log "Hvem gjorde hvad"; every enquiry
  event and staff audit line carries the person's name.
- **The shared password** (`ADMIN_PASSWORD`) only creates the first owner:
  it stops opening the panel the moment an owner has chosen a password,
  and fails closed if the database cannot say (`ADMIN_PASSWORD_LOGIN=on`
  on the host reopens it, the way in while the database is down). A
  locked address gets 429.
- **The cookie's key** is `ADMIN_COOKIE_SECRET`, else
  `ADMIN_SESSION_SECRET`, else the password; middleware and Node read the
  same order. A reader's write to `/api/` is refused at the edge, except
  sign-out and their own account (`/api/admin/konto`); handlers check
  again with `adminWriter()` / `adminOwner()`. The account functions
  re-read the request's session (`liveActor`), never trusting a passed
  actor; `lib/sales-db.ts` opens each export with `adminOnly`,
  `ownerOnly` or `sweepOnly`. `attack.mjs` checks all of it, and
  `scripts/verify/accounts.mjs` runs the whole flow on the real Postgres,
  last, since an owner shuts the shared password.
- **Sales tools** (`lib/sales-db.ts`): a stage (Ny henvendelse, Tilbud
  sendt, Vundet, Tabt) and value per enquiry, saved with the follow-up as
  one case; quotes (`T-YYYY-NNNN`, lines, 25 % VAT, a one-page PDF from
  `lib/quote-pdf.ts`, sent by mail as an attachment); reply templates
  editable under Beskeder ("Skabeloner", `{fornavn}`, `{navn}`,
  `{firma}`); a reply draft saved as it is typed; the overview's
  "Venter over et døgn" and median reply time; a search over the whole
  panel (`/admin/soeg`).
- **The morning jobs** ride the staff sweep (`/api/cron/staff`,
  `runAdminJobs`): enquiries are deleted 24 months after their last
  activity (the privacy policy says so; change one, change the other),
  from 05:00 the changed pages go to IndexNow, the Search Console report
  is fetched from 06:00 when the API is set up, and from 07:00 a mail
  lists the day's follow-ups.
- **The owner's backup** (`/api/admin/backup`, System): every table as
  JSON, without sessions, tokens, codes, push keys, photographs or any
  hash or secret column; the overview reminds the owner after 30 days.
- **Visits are counted by Copenhagen day**, not UTC.
- **A missing message answers 200, not 404**, with the panel's own
  "Findes ikke": the layout's `<Suspense>` round the page is a hydration
  fix that must stay, and it sends the status before the page runs.

---

## The installed app

Since 28 November 2026 the site installs as an app (the owner asked for it):
`app/manifest.webmanifest/route.ts` (linked by the site layout; the time clock links its own), icons drawn from the one tile in `lib/brand-mark.tsx`, and
`public/sw.js`.

- **The worker registers only in an installed window** —
  `components/AppServiceWorker.tsx` checks `display-mode` first. In a browser
  tab nothing is stored, and the privacy policy says so; change one, change
  the other.
- **It never touches `/admin`, `/api`, `/_vercel`, a non-GET, another origin
  or an RSC request**, it decodes a path before deciding (as middleware does),
  and it keeps a page only if the response is not `no-store`, `private` or
  `noindex`. A copy of a panel page would be the inbox outside all three
  gates. `scripts/verify/installed-app.mjs` proves it with a real session in
  an installed window, and the `app` cases in `attack.mjs` with the encoded
  addresses.
- **The footer's "Installér appen" appears only where it works**
  (`components/InstallApp.tsx`): after the browser's `beforeinstallprompt`
  (caught by an inline script in the layout, since it can come before React),
  or on an iPhone/iPad, where it opens a sheet with Safari's three taps
  (Apple lets no website install itself). It opened one line of text there
  at first and the owner, pressing it on an iPhone, reported it as broken:
  pressing it has to visibly open something. Never in the installed app,
  never as a dead button in Firefox or desktop Safari.
- **Pages are network-first**; the copy answers only when the network has
  failed. Bump `VERSION` in `sw.js` to drop every copy. To retire the worker,
  ship one whose install handler unregisters it — `/sw.js` is served
  `no-store`, so every installed copy picks that up on its next launch.

## The team (the panel's Team section)

Since 7 December 2026 the people on the site are kept in the panel
(`/admin/team`, the owner asked for it): name, role and presentation in
Danish and English, an optional public email and phone, whether they answer
enquiries, which market they are first contact for, the order, and a
photograph. `lib/company.ts` keeps the built-in team: what a site with no
database shows, what the section is seeded with once (`team_meta`), and what
the pages fall back to if the database cannot be read.

- **The pages read `getTeam()` (`lib/team.ts`)**, never the built-in list:
  /om-os, the front page's closing band, /kontakt, the fleet page, every
  article's byline and Person schema, the feed and llms.txt. It is cached
  under the tag `team`, and every route under `/api/admin/team` calls
  `revalidateTag` after a write, so a change is on the static pages at their
  next visit. A new reader of the team goes through `getTeam()` too. The
  /om-os "Opdateret" date still follows git: the panel changes a card, not
  the page's text.
- **`lib/team-db.ts`: every export opens with `adminOnly()`**, except
  `publicTeam()` (visible rows, public columns) and `publicTeamPhoto()` (one
  photograph by id and its random version). `attack.mjs` checks both from the
  source, and that each team route checks the session and then
  `crossSitePost()`.
- **A photograph is never stored as sent.** The cropper in the panel draws
  the chosen square at 800px and sends a JPEG; `lib/team-photo.ts` accepts
  only bytes that begin as JPEG, PNG or WebP (not the name, not the claimed
  type), at least 200px, at most 4 MB, and draws it again as a 640px WebP:
  upright, sRGB, no EXIF. It is kept in `team_photos` and served at
  `/team-foto/<id>/<version>.webp`, cached for a year; a replaced one stays a
  day for pages cached before the change.
- **An article's author cannot be hidden or deleted** (the byline and the
  Person `@id` point at the card); a hidden person is nobody's first
  contact; there is one first contact per market, held by a unique index.
- **The id never changes**: it is `/om-os#<id>` and the Person `@id`.
- **The editor shows the photograph from the server's answer**, not from a
  refresh of the page: a `router.refresh()` that fetched the new photograph
  was, about one time in four, never applied.
- `npm run verify` runs `scripts/verify/team.mjs` on the time clock's real
  Postgres, in a real browser: the seed, a presentation reaching /om-os, the
  cropper end to end with EXIF gone, harmful files refused, a new person
  taking a market, moving, hidden and deleted, and the author rule.

## The time clock (staff)

Since 28 November 2026 the site has a time clock the owner asked for:
`/medarbejder` (an employee's phone), `/medarbejder/terminal` (the office
tablet) and `/admin/medarbejdere` (the manager). It holds every employee's
hours, leave and sickness, so it is the second thing here worth attacking.

- **Every exported function in `lib/staff-db.ts` opens with its gate** —
  `adminOnly()`, `staffOnly()`, `terminalOnly()`, `leaderOnly()` for a
  department's leader, or, for a calendar app fetching an employee's link,
  `feedOnly(token)` — and `attack.mjs` checks it from the source. The doors without a session are `staffLogin()` and the
  forgotten-PIN pair below, all behind the address lockout. The
  employee's functions take no id: they read the employee the cookie names.
  The pages read through those functions first; their layout gates nothing.
- **Its own cookies**, signed with a key derived from the panel's secret under
  its own label (`STAFF_SESSION_SECRET` overrides it): an employee cookie
  carries the PIN generation, so a new PIN, a reset, a deactivation or "Log
  ud på alle enheder" signs every phone out; a tablet cookie opens the tablet
  page and nothing else, and setting a tablet up signs the panel out on it.
- **PINs** are six digits, scrypt-hashed, locked for 15 minutes after five
  wrong (per employee) or thirty (per address); the manager can lift a lock.
  A new PIN is shown to the manager once, carried in a two-minute cookie,
  never in a URL. An employee signs in with the number or a username, which
  is never digits only (a login of digits is read as a number).
- **A forgotten PIN comes back by email** (30 November 2026, the owner's
  choice: the daily login stays the number and the PIN; email is only the
  way back). "Glemt din PIN-kode?" on the login screen, shown only where
  `RESEND_API_KEY` is set: the number or username, a six-digit code to the
  email on the profile (`staffRequestPinCode`), then the code and a new PIN
  (`staffResetPinWithCode`), which signs the employee in, every other phone
  out, and lifts a PIN lock. A code to type, never a link: on an iPhone a
  link from Mail opens Safari, not the installed clock. The code is kept as
  a scrypt hash, good for 15 minutes and five tries, only the newest
  works, three an hour per employee, ten requests per address in 15
  minutes, a wrong code counts as a wrong PIN for the address, and rows go
  after a day. Asking answers the same whether the employee exists or has
  an address. The email is required on every profile (the owner: it is
  typed when the employee is created) and only the manager sets it: the
  form asks for no address, so a code goes to that one and nowhere else,
  and nobody can aim it at an inbox of their choosing. An older profile
  without one says so in the panel's Adgang section; until it is added,
  the manager gives a new PIN, as before.
- **A new employee is invited by email** (11 December 2026, after a
  comparison with the staff apps Danish workplaces use): "Send en
  invitation på e-mail" is ticked when an employee is created, and "Send
  invitation" sits in the Adgang section. The email (`sendInvitation`)
  carries the clock's address, the number and a code good for seven days
  (`INVITE_DAYS`, a row of kind `invite` in `staff_pin_codes`, which does
  not count against the three codes an hour); on the login screen "Har du
  fået en invitation?" opens the code screen with the number asked there,
  and the code and a PIN of the employee's own choosing sign them in. A
  newer code of either kind replaces an older; codes go a day after they
  expire. The PIN the panel shows once still works for a manager who
  hands it over in person.
- **Reminders on a schedule** (11 December 2026): the rule is
  `dueReminders()` in `lib/staff-time.ts` (an hour, or 30 minutes or two
  hours, before a planned shift; 15 minutes past its start without a
  clock-in; 30 minutes past its end, or 12 hours after a clock-in on a day
  without a plan, still clocked in; nothing on a day of approved leave),
  checked in `staff-rules.mjs`. `runReminders()` sends what is due as push
  only, once (`staff_reminders`, kept two weeks), tells the department's
  leaders that someone has not come in without saying who, and emails the
  manager only if the panel says so. Its gate is `sweepOnly()`: with
  `CRON_SECRET` on the host the caller must bring it, compared in constant
  time, and either way the sweep runs only if it wins the minute's claim
  in `staff_settings`. `/api/cron/staff` answers an empty 204 to everyone.
  `.github/workflows/staff-reminders.yml` calls it every twenty minutes
  from 03:00 to 22:40 UTC (set the same `CRON_SECRET` as the repository's
  Actions secret if it is set on Vercel; GitHub pauses scheduled workflows
  after 60 days without a commit). GitHub's schedule is best effort and
  ran it only nine times in its first six days (measured 17 December
  2026), so `vercel.json` also has a Vercel cron, once a day at 06:00 UTC
  (the free plan allows no more), which keeps the morning jobs daily.
  Reminders on time need a caller that keeps the twenty minutes, such as
  a free external scheduler the owner sets up. Not more often, and not round the
  clock: every call wakes the free Neon database for five minutes, and
  every ten minutes all day spent about 90 of its 100 compute hours a
  month; past them Neon stops the database until the month ends. The settings and when it last ran are in the staff page's
  Stempelure view, "Påmindelser og varsel".
- **A clock-in is one transaction** under a per-employee advisory lock, at
  read committed (said, not assumed: under a snapshot taken at the first
  statement six simultaneous taps recorded six), and it writes only if the
  last live event is still the one read before the state. It compared the
  event's kind once, and an employee who forgot to clock out could not clock
  in the next morning; `staff.mjs` keeps that case.
- **The employee's screen is four tabs and a round menu button** (30
  November 2026, after the reference apps): Stempl, Vagter, Anmodninger and
  Beskeder in a blue bar at the bottom, the round white button in its
  middle opening a sheet with everything (the parts of Vagter and Beskeder,
  Timer, Mig, the language, signing out), and "Mig" also behind the person
  in the header, whose middle names the screen (the page's one h1): the
  clock and today first, nothing else on that tab. Anmodninger opens with
  "Afventer svar", everything still waiting for an answer and whom it waits
  for; the menu ends with Kolleger (every colleague, searchable, with their
  department, whether they are on shift now, later today or when next, and
  their phone number as a tap to call unless its owner hides it under Mig,
  never an email: the owner, 1 December 2026, colleagues must be able to
  reach each other) and Hjælp, the employee's questions as headings with
  short answers that only describe what the clock does. Timer counts the
  year's approved absence by kind on days the employee would work
  (`absenceDays`) and links what still waits. Mig lists what the panel
  holds about the employee (number, username, title, employment, start
  date, email, phone, and since 11 December 2026 the emergency contact
  the manager keeps), read only, with "Skriv til din leder": the manager
  keeps the profile, so a mistake is put right by asking. The menu is the
  browser's own modal `<dialog>` (the page behind it inert, Escape closes,
  the focus returns to the button or to the new screen's title), and
  nothing in it may re-run on the clock's one-second tick: an effect that
  did threw the keyboard's focus back to the first row every second.
  Once clocked in, the big button clocks out and the break is
  the second (a break started by habit at the end of the day runs all
  night). A forgotten clock-out in the last two weeks is said on the clock
  itself, with the way to ask for the correction. "Syg i dag" asks once more
  before it records. The tablet orders its buttons the same way
  (`allowedActions`).
- **The shift plan** (29 November 2026, `staff_shifts`, one shift per
  employee per day, same-day only): the manager plans in the directory's
  Vagtplan tab, one table for the team (`components/staff/ShiftPlanner.tsx`:
  a row per employee with planned against contracted hours and the cost at
  the hourly rate, a column per day, totals per day, a colour per shift type).
  A day opens one dialog: a shift type is one tap (`staff_shift_types`, the
  manager's own list, three seeded once), "Læg vagttypen mandag til fredag"
  fills the week, "Andet tidspunkt" takes a time of its own, "Fjern vagten"
  removes it. A week is filled from the fixed week, copied from the last,
  repeated up to eight weeks forward (it fills, never overwrites) or
  cleared; with a department filter on, these touch that department only.
  Those four sit in one disclosure, "Fyld eller ryd ugen", a line each on
  what it does (1 December 2026: on a phone the toolbar was six rows of
  buttons); the week buttons and the department filter stay outside it, a
  locked week included, which hid the filter before.
  The cell warns of leave, a day the employee said does not suit, under 11
  hours' rest and a seventh day (`planWarnings`), and a past day says that a
  change rewrites its norm. "Udskriv ugen" prints the table alone. A
  department's staffing per weekday is set under Afdelinger
  (`staff_departments.staffing`), and the day's total reads "3 af 4" with
  "Mangler 1" under it; with no filter the departments' needs add up. The
  notice period (`plan_notice_days`, none or one to four weeks) is set
  with the reminders: changes closer than it are counted in the send box
  and marked in the list of changes, never refused (11 December 2026).
- **A change to the plan is a draft until it is sent** (`staff_shift_drafts`):
  the employees, the clock, the rules and the export read only the sent
  plan; "Send til medarbejderne" makes every change live and tells each
  employee whose days changed (a mark on the Vagter tab, "Ny" on the day,
  an email if they have one), "Fortryd" drops them. A planned shift is the
  day's norm before the fixed week, and a week with any planned shift
  follows the plan alone (`planFor`, `expectedMinutes`).
- **The employee's plan**: one week at a time, the next shift, who else is
  on shift that day, and their own shifts in the phone's calendar (below).
  A free day ahead can be marked "Kan ikke" (`staff_unavailable`, eight weeks ahead), the
  whole day or from one time to another, and a fixed time repeats
  (`staff_availability_rules`: a weekday, every week or only the even or
  odd ISO weeks, the whole day or a time, from a date and until one;
  `ruleCovers`, `unavailableBetween`). The manager sees both while
  planning, as "Kan ikke 14:00–18:00 (fast)" in the cell, and a shift is
  flagged only where it touches that time (`overlapsUnavailable`); a shift
  sent into it anyway says so on the employee's shift. It is a notice,
  never a refusal.
- **The phone's calendar follows the plan** (30 November 2026, the owner:
  it must connect and add and remove by itself). "Forbind kalenderen" on the
  Vagter tab makes a calendar link (`/api/medarbejder/kalender/<link>.ics`)
  that Apple's calendar opens as webcal, Google's through its own "add by
  URL", anything else as a copied address; the calendar app then fetches it
  by itself (`REFRESH-INTERVAL` asks hourly; Google keeps its own pace), so
  a sent shift appears and a removed one disappears. A draft never does.
  The link is the key, because a calendar app sends no cookie: the
  employee's id and an HMAC over the id, the PIN generation and the link's
  own generation (`lib/staff-auth.ts`, its own key label), checked on every
  fetch by `feedOnly()`; nothing readable is stored. "Lav et nyt link",
  "Stop forbindelsen", a new PIN, "Log ud på alle enheder" and a
  deactivation each kill it for good (the generation only goes up), and a
  dead link answers the same 404 as one that never existed. It gives that
  employee's sent shifts from eight weeks back and nothing else, and keeps
  only when it was last fetched, which the screen shows as proof it works.
  The one-time file (`/api/medarbejder/kalender`) stays as the quiet
  alternative.
- **A swap needs the colleague and the manager** (the owner's rule,
  `staff_swaps`): an employee offers a shift ahead to a colleague, given
  away or for one of the colleague's; the colleague says yes or no; the
  manager approves under Anmodninger, and only then do the shifts move. It
  is checked at every step (both still employed, shifts unchanged, nobody
  given a day they work or are on leave, no week flipped between plan and
  fixed hours) and expires when its day comes. Colleagues see each other's
  coming shifts for this; the privacy text says so.
- **Open shifts take the manager's yes too** (29 November 2026, after the
  owner showed two planning apps, `staff_open_shifts`): the manager posts
  one in the plan's first row ("Ledige vagter", for everyone or a
  department); an employee releases a shift of their own from its details
  ("Frigiv vagten", with a reason) and it stays theirs until it is given
  away; a colleague asks for one under Vagter, Ledige; the manager approves
  under Anmodninger, and only then does it move, checked as a swap is
  (`takeProblem`). It expires when its day comes. Since 13 December 2026
  (the owner: an employee who cannot go that day puts it in the app and a
  colleague takes it) today's shift can be released too, until it starts
  and before a clock-in ("Jeg kan ikke komme i dag" under the employee's
  own shift on the first screen opens it); a release tells the colleagues
  who could take it (same department, free that day, not on leave) by
  push, the department's planning leaders, and on the day itself the
  manager by email. A leader with the plan right answers a request in a
  department they lead (`leaderDecideOpenShift`), never one they released
  or asked for, never one posted for everyone. The panel and a leader
  answering at once give the shift once: one advisory lock per request,
  every write only while it still waits (`decideOpenShift`).
- **A shift is one tap**: a day in "Mine vagter" opens its details (time,
  hours, type, department, note, who else is on, when it was last sent) and
  the two things to do with it, send it to a colleague or release it. The
  Vagter tab has three segments: Mine vagter, Ledige and Afdelingen (who
  works when in the employee's department, one week at a time, a column
  per day on a wide screen). A segment shows only itself.
- **The employee's screens are built like a staff app** (30 November 2026,
  the owner: "as professional as those pictures", and the same day, of the
  first dark attempt, "very amateur"; `components/staff/look.tsx`): light,
  as the reference apps are, a grey page with white cards on a soft shadow
  (`CARD`), titles underlined in Kestro blue, pill buttons, a blue title bar
  on a sheet, the month calendar under a blue bar, the tablet in the same
  light; the manager's panel keeps the site's dark look. A list of shifts is a date column beside a card with the shift type's
  colour down its edge, grouped by week (Mine vagter, Ledige, and Timer,
  where a day shows planned beside clocked); a person is their initials in
  a circle; the sheet's two actions carry their icons; nothing to show is
  an icon and one line; the timesheets are a list of months to download;
  fixed times are also drawn on a week line from 00 to 24. Kestro's colours,
  none of the other apps' branding.
- **Firmanyt** (`staff_news`) is the manager's notice to everyone or one
  department, beside the thread with the leader under Beskeder, marked
  until it is read (`staff.news_seen_at`). It is not a chat: employees read
  it, nobody answers it. The panel shows under each item "Læst af 3 af 5"
  and, for twelve or fewer, who has not read it yet (11 December 2026).
- **Leave is asked for on a month calendar** (`components/staff/LeaveCalendar.tsx`,
  this month and six ahead under Anmodninger): shifts, public holidays,
  approved leave, sickness and what is still pending; two taps put the first
  and the last day into the form, which stays the one way to ask.
- **A past day can be put right from where it is read**: under Timer every
  day shows the planned time beside the clocked one, and "Ret" opens the
  correction under Anmodninger with the day and the most likely missing
  stamp filled in. The employee's own month downloads as a spreadsheet
  (`/api/medarbejder/timeseddel`, the time clock's CSV format in
  `lib/staff-csv.ts`, through the employee's own gate, no id taken).
- **A clock event off the plan needs a reason** (the owner's request,
  `deviationFor`): in more than 10 minutes after the planned start, out more
  than 10 before the planned end or 15 past it; without a plan, only time
  past the day's norm; hourly staff only on a planned day; a clock-out
  belongs to the day its shift began. The server refuses the stamp without
  one (`reason_required`), on the phone and the tablet alike: two ready
  answers and one to write. The manager reads it beside the time, under
  "Afvigelser i dag" and in the day export. Never a deduction: the hours are
  what was worked.
- **Pay is the manager's to set and the employee's to read.** The hourly
  rate (`staff.hourly_rate_ore`) is set in the profile; the employee sees
  their own rate and the gross for today and the month (hours times rate,
  before supplements, pension and tax), nobody else's; the summary export
  ends with the rate and the gross. No other money figure: there is no
  payroll engine here.
- **The employee asks, the manager writes.** A correction request
  (`staff_requests`) never writes a time itself: approving writes the
  manager's entry with the employee's reason. Messages (`staff_messages`)
  are one thread per employee, read only by that employee and the panel.
  Email notices (`lib/staff-notify.ts`, Resend, `STAFF_NOTIFY_TO`) say that
  something is waiting and link to it; they never carry a message's words, a
  reason or a sick day. Without `RESEND_API_KEY` nothing is sent. The one
  email that carries something to type is the forgotten-PIN code, which
  the employee asked for themselves.
- **Push notices go beside every email** (30 November 2026, the owner chose
  it as the most important next step): one internal `tellStaff()` in
  `lib/staff-db.ts` sends both, plus a push-only one for Firmanyt. Web Push
  is written out in `lib/web-push.ts` on Node's crypto (RFC 8291 aes128gcm,
  RFC 8292 VAPID; `staff-rules.mjs` checks it against the RFC's own worked
  example), no package. Keys: `STAFF_PUSH_PUBLIC_KEY` and
  `STAFF_PUSH_PRIVATE_KEY` from `node scripts/staff-push-keys.mjs`, set on
  the host, never in the repository; without them nothing is sent and the
  switch under Mig is not shown. A subscription (`staff_push`) may point
  only at the browsers' own push services over https (the server posts to
  it: anything else would let an employee make the server call an address
  of their choosing); it is tied to the PIN generation, so a new PIN, a
  reset, a deactivation or "Log ud på alle enheder" silences every older
  phone, and signing out on a phone drops that phone's. The payload is the
  kind, the sentence of the email and the tab, never content. The worker
  (`public/medarbejder-push.js`, scope `/medarbejder`, served `no-store`)
  shows the notice and opens the clock; it has no fetch handler and no
  cache, which `attack.mjs` checks, so the clock stays network-only. On
  iPhone and iPad it works only in the installed app, and the switch says
  so. `staff.mjs` runs a push service of its own on localhost (allowed only
  under the verification fixture) and opens what arrives.
- **Notices and emails follow the employee's language** (11 December
  2026): the language the clock shows on their phone is kept on their
  record (`staff.lang`, saved by `staffRememberLang()` when the page is
  opened), and `tellStaff()` sends each sentence in Danish, English or
  Persian by it, the push title and the email around it included. A new
  notice is written in all three (`{ da, en, fa }`).
- **The clock speaks Persian too** (18 December 2026, the owner: the staff
  section in Persian "even for the employees"). `StaffLang` is `da`, `en`
  or `fa`; the Persian words are `lib/staff-copy-fa.ts` (the same keys as
  the Danish in `STAFF_COPY`, in the terms Persian attendance software
  uses: تردد, حضور و غیاب, مرخصی, کارکرد) and a `fa` row in every label
  map. The switch is three buttons (`LanguageSwitch`, on the sign-in, in
  the menu and on the tablet) that reload the page. In Persian the clock's
  layout sets `dir="rtl"` and Vazirmatn's Farsi Digits cut
  (`lib/fonts/persian.ts`, also the panel's Persian face), which draws
  every digit as a Persian one, times, fields and dates included, while
  what the page sends stays Latin. The screens use logical classes
  (`ps-`, `start-`, `text-end`, `rounded-s`), a chevron mirrors, the
  toggles slide the other way, and the week line from 00 to 24 runs from
  the right (`insetInlineStart`). The seeded shift types and the public
  holidays read in Persian; what people typed does not. The employee's
  own timesheet has Persian headings; the payroll export stays Danish.
  `scripts/verify/staff-copy.mjs` fails the gate on a key, list or
  placeholder Persian or English lacks against the Danish, and on Persian
  that breaks the panel's rules; `staff.mjs` opens the sign-in, the tablet
  and every tab, segment and menu screen in Persian at 390 and fails on a
  Danish or English sentence left, a wrong `dir`, overflow or axe.
- **A month approved for payroll is locked** (`staff_month_locks`): no
  correction, leave or request touches it until it is opened again with a
  reason, which is logged. Only a month that is over can be locked, so
  clocking in is never refused by a lock. The employee sees it: a lock on
  the month and its days under Timer, and no "Ret" in it.
- **Danish holiday** is 2.08 days a month in the holiday year from
  1 September, used where the employee would work, plus the manager's
  carried-over days (`holidayBalance`). Norway's rules are not counted.
  The panel also shows the 48-hour average over 17 weeks and flags a
  seventh day in a row without a day off.
- **An employee can download everything held about them**
  (`/api/medarbejder/data`): the profile without the PIN hash, every event,
  absence, shift, request, message, day or fixed time marked "Kan ikke",
  swap, open shift they released or asked for, the push service of each
  phone with notices on, whether the calendar link is on and when it was
  last fetched, the codes by email (an invitation's or a forgotten PIN's,
  when, never the code), the reminders sent in the last two weeks, their
  reports of shortages and faults, and the departments they lead.
- **What is recorded is fixed:** the server's time (never the device's), the
  kind of device, an optional note. No location and no IP address against an
  employee — the owner chose that. A correction never deletes: it voids with
  a reason and adds the manager's entry, both visible to the employee, and
  everything lands in `staff_audit`. Records older than five years are purged.
- **The rules are in `lib/staff-time.ts`** (Copenhagen days, Danish and
  Norwegian holidays, contract hours over Monday to Friday or a fixed week
  per weekday, hourly pay with no norm, which leave is neutral and which
  spends the balance (nine kinds since 11 December 2026: holiday, a
  holiday-off day, time off in lieu, care day, course or training,
  parental leave, unpaid, sick and child's first sick day), the late flag, the 11-hour rest between days, counting
  from the later of the first working day and the day the employee was
  added, and today owing nothing until it is over). Change them there and
  nowhere else; the screens, the export and the panel all call it.
  `scripts/verify/staff-rules.mjs` checks them on known dates.
- **The manager's panel puts what waits first** (30 November 2026, after a
  review of it on a phone): the tab strip comes right under the heading,
  and the day's overview (in, on break, out, missing, off, waiting) and the
  lead are on the first view only, two tiles to a row on a phone; the other
  views go straight to their work. Anmodninger lists the kinds with
  something waiting first, and an empty kind is its heading and one line.
  Beskeder puts the employees' conversations before Firmanyt. An
  employee's page, nine screens on a phone, opens with "Gå til" links to
  its parts, a count on what waits. A note field beside "Godkend" takes its
  own line on a phone. A registration the manager adds opens the month it
  is in, not the one that was open. Every line of the log is said in words
  (`lib/staff-audit-labels.ts`): `staff-rules.mjs` reads each `audit()`
  call in `lib/staff-db.ts` and fails on an action with no label, because
  the panel printed "message:send" and "shift:set" raw until it did.
- **The staff section speaks Danish, English and Persian** (18 December
  2026, the owner: this section only, Persian fully right to left). The
  pages under `/admin/medarbejdere` (the eight views, an employee's page,
  "Ny medarbejder") and the components they render (the plan, the
  confirmations, the profile fields) read their words through
  `lib/panel-i18n`: `panelT()` on the server, `makeT()` in a client
  component; the key is the Danish sentence itself, a `|` gives the same
  Danish word a second meaning ("Pause|kolonne"), and each table holds
  `[en, fa]`. The choice is the `kestro_panel_lang` cookie (path `/admin`,
  a year), set by the three buttons at the top, which reload the page (a
  `router.refresh()` was fetched and not applied on a phone).
  `PanelFrame` sets `lang`, `dir` and Vazirmatn (its Farsi Digits cut,
  `lib/fonts/persian.ts`) round the section, and
  since the owner's second look ("as if this section had always been a
  Persian site") the panel's frame follows while the section is open
  (`components/admin/AdminFrame.tsx`, its words in
  `lib/panel-i18n/chrome.ts`): the sidebar moves to the right, the phone's
  bar, menu, account box, search and the shared-password notice speak the
  language, and the document's own `lang` and `dir` change. Since 19
  December 2026 (the owner: in Persian, "create your own account" opened a
  Danish page) the accounts page `/admin/konti`, the search the frame's
  box opens (`/admin/soeg`), the panel's not-found, error and loading
  screens, and the sign-in follow too
  (`lib/panel-i18n/accounts.ts`, `ACCOUNTS`): every step of a new account,
  the password chosen from the link and the phone's code, the notes the
  account routes leave (`AccountNote`, the Danish sentence and its values,
  said in the reader's language), the log, and the invitation or reset
  mail when the person asks for it themselves (a hidden `lang` field, since
  the language cookie lives on `/admin` and never reaches `/api`). An
  invitation to someone else stays Danish. On every other panel page the
  frame is Danish. **Digits typed on a Persian keyboard are digits**
  (`lib/digits.ts`, `asciiDigits`; 19 December 2026: JavaScript's `\d`
  and Postgres's `[0-9]` know only the Latin ones, and «۱۲۵» signed nobody
  in): every place that reads a number, a PIN, a code, a phone or a
  search from what was typed reads it through `asciiDigits` or
  `latinDigits` first, and a six-digit field's `pattern` accepts ۰–۹ and
  ٠–٩. A phone number shown in a Persian line sits in `<bdi dir="ltr">`
  or LRI … PDI: its space-separated groups were drawn in reverse order. Layout uses logical classes and
  properties (`ms-`, `pe-`, `start-`, `inset-inline-*`) so it mirrors by
  itself. Persian uses the words Persian attendance software uses (تردد,
  حضور و غیاب, مرخصی, تاریخچه), Persian digits, also inside form fields
  (`t.input`), Gregorian dates in Persian month names, and "kroner" as
  کرون; a number typed in Persian digits is read (`numberField`). A Latin
  name inside a Persian sentence is set apart with Unicode isolates. What
  people typed (names, departments, tasks, messages) and the export files
  stay as they are, and the export says so; the three shift types the
  clock seeded (Tidlig, Dag, Sen) and the tablet's suggested name are the
  clock's words and are translated (`t.typeName`). `scripts/verify/panel-i18n.mjs` fails the
  gate on a key with no translation in a table its page loads, a
  placeholder lost, Latin letters, Latin punctuation, straight quotes, a
  space where Persian writes a half-space, or Arabic ي/ك in Persian;
  `staff.mjs` opens every view in English and Persian at 390 and 1440 and
  fails on a Danish sentence left anywhere on the screen, the frame
  included, overflow, a wrong `dir`, the open tab off the screen, or axe,
  and checks that the inbox stays Danish. A new sentence in
  the section is written as `t("…")` and given its two translations in
  the same change.
- **A department has leaders, who answer for it in the clock** (1 December
  2026, the owner: employees grouped, and the bosses of each group in
  control). The panel names them under Afdelinger
  (`staff_department_leaders`); a leader is an employee, signed in with
  their own PIN, who gets "Din afdeling" in the menu, a count on the menu
  button: the team today (in, on break, away, not in by the plan, with a
  tap to call; "Fravær i dag", never why, since sickness is the panel's to
  know), the leave and corrections waiting, and the reports below, each
  answered there; a locked month says so. `leaderOnly()` opens every leader action and
  `leaderMay()` checks the person is active and in a department they lead;
  their own requests are never theirs to decide (they stay with the panel
  or another leader), and a leader never sees pay, why someone is away, or
  panel messages.
  The approving is the panel's own code (`decideAbsence`, `decideRequest`),
  logged as "afdelingsleder". Leaving the role or the company shuts it at
  once, and leaving the company ends it for good: taken back on, nobody
  leads again until the panel says so.
- **A leader has the rights the panel gives** (11 December 2026, the
  owner: a leader is added beside the employees, and gets the rights they
  should have). The staff page's Administration part has Ledere ("Ny
  leder" beside "Ny medarbejder"): a person, the departments they lead and
  six rights (`lib/staff-rights.ts`, `staff_leader_rights`): leave,
  corrections, reports, plan, news and hours. No row is the first three,
  what a leader could do before rights existed. `leaderOnly(right)` checks
  the right as well as the leadership, and without it the leader is
  refused as signed out. With the plan right a leader plans their
  departments' people from today to eight weeks ahead, never themselves,
  a past day or a locked month, as drafts sent with "Send til
  medarbejderne" (`publishDrafts`, which sends only their people's); with
  news they write to a department they lead (ten a day, signed with their
  name); with hours they see the team's worked against expected for the
  week and month, never pay; with the plan right they also answer a
  colleague's request for a released shift (above). Swaps, open shifts
  posted for everyone, the fixed week and the export stay with the panel.
  A leader wears a crown (`components/admin/LeaderCrown.tsx`) wherever
  names stand: the panel's list, plan, Ledere and Afdelinger, an
  employee's page, and in the clock Kolleger, På arbejde i dag and the
  department's week (13 December 2026, the owner: a crown beside every
  admin). The panel's list says "Vagt i dag 08:00–16:00" on everyone who
  works today, and filters on it ("På vagt i dag").
- **Mangler og fejl** (`staff_reports`, 1 December 2026, the owner: if the
  meat runs out or a chair breaks, the employee writes it straight to their
  boss): something short, broken or else, a line of text, ten an hour at
  most. It goes to the leaders of the employee's department and to the
  panel (under Anmodninger); either takes it ("I gang") or closes it
  ("Klaret") with a word back, which the employee sees, and until then it
  is under "Afventer svar". The notices say only that a report is waiting
  or has moved, never its words; the panel's email links to Anmodninger,
  where it is answered.
- **A shift carries its task** (`task` on `staff_shifts`, the drafts and
  open shifts, at most `TASK_MAX` characters; 1 December 2026, the owner:
  one at the till, another on something else, and everybody sees who does
  what). The manager types it in the day's dialog, offered from the tasks
  used in the last twelve weeks, and "Gem opgaven" changes it alone; it is
  a draft until sent, like the time. The employee's first screen has "På
  arbejde i dag" under the clock: their own task as large as a heading,
  then everyone on the plan that day with time, task and a tap to call.
  The task also stands on the next shift, the day in Mine vagter, the
  shift's details, the department's week, an open shift and the
  calendar's event ("Vagt: Dag, Kasse"). Filling a week from the fixed
  week leaves it empty; a swap or an open shift carries it with the shift.
- **The functions run in Frankfurt, beside the database** (11 December
  2026, the owner: "why is it slow"): `vercel.json` sets `regions` to
  `fra1`, where the Neon store is. Until then they ran in Vercel's default
  `iad1` (Washington), so every query crossed the Atlantic and back, about
  90 ms each, and every page and tap from Denmark crossed it once more.
  Never move one without the other.
- **Speed is a rule, not a pass afterwards** (1 December 2026, the owner
  found the clock slow; measured with a simulated 80 ms database the page
  took 2.5 s over 28 round trips in a row and the first request after a
  start ran 68 DDL statements). Every query over the Neon HTTP driver is
  a round trip, so: the schema runs only when the fingerprint of
  `createSchema` (`SCHEMA_MARK`, kept in `staff_settings`) has changed; a
  page loads what does not depend on each other in one `Promise.all`
  (`rowsOf` types a query for it), never one `await` after another;
  `staffById` is cached per request, so the gate and the page share one
  read; and the one-second clock is its own component (`LiveClock`), the
  rest of the screen ticks every 30 seconds, because a tick at the top
  re-rendered every tab every second. A new read goes into the existing
  `Promise.all`, not after it.
- **The last working day closes the clock by itself** (11 December 2026):
  from the day after "Sidste arbejdsdag", signing in, the tablet, a code
  by email, an invitation and an open session answer as if the number did
  not exist (`hasLeft()` in `lib/staff-db.ts`), and the reminder sweep, a
  profile saved with a past last day, or the employee's next request
  unticks "Aktiv" as the manager would (`retireEnded()`: a new PIN
  generation, leading ended, logged "staff:ended"). Unticking "Aktiv" on
  an active employee asks for its own tick (`LeaveConfirm`, the server
  refuses the save without it), and a leaver's coming shifts become open
  shifts in their department (`freeLeaverShifts`, logged
  "staff:shifts_freed"; 13 December 2026: left under a name that could no
  longer clock in, they were holes in the week nobody saw).
- **The panel says whom a reminder reaches** (11 December 2026): reminders
  go by push only, so the employee's Adgang section says on how many
  phones notices are on, the reminders card counts "X af Y", and the card
  turns amber when the sweep has never run or has not run for half an
  hour. The staffing count under a day leaves out who is on approved
  leave that day.
- **Departments** group the directory and the export. One is deleted only
  when nobody, former employees included, is in it.
- **No language prefix, no index, no sitemap, no offline copy**: middleware
  leaves `/medarbejder` alone, `next.config.mjs` sends `noindex`, and
  `public/sw.js` never touches it; the push worker only shows notices. It installs as its own app
  (`app/medarbejder/manifest.webmanifest/route.ts`, start and scope
  `/medarbejder`), which is why the site's manifest is a route linked by the
  site layout and not a file that Next would put on every page.
- **`npm run verify` runs it against a real Postgres**: a third server with
  `scripts/verify/staff-fixture.cjs` (PGlite behind the Neon driver) and
  `scripts/verify/staff.mjs`. Add a step when you add a rule. It runs on
  any day: a step opens the month its date is in and reckons from what is
  already earned, never from today being in November (three steps failed
  on 1 December 2026 for that alone).
- **The clock's screens are measured for contrast** (8 December 2026): axe
  reads the sign-in, the tablet, every tab, segment and menu screen and the
  panel's plan in `staff.mjs`. The light look kept two of the dark one's
  colours unnoticed (the tablet's setup line at 1.07:1, a past day faded to
  3.6:1); a past day is faded to 85% on the phone and 80% in the plan, no
  further.

## Design

- **Two light sections on the front page, on purpose.** The answer block and
  the written-quote section sit on `bg-paper-dim` (the brand board's
  #F3F4F6); everything else is navy. That is the page's rhythm — eight navy
  bands in a row read as one. A panel on a light section is `.sheet`, never
  `.plate`.
- **`.plate` is the panel**: one flat step lighter than the navy, a
  hairline round it and a faint lip at the top. `.plate-lift` is the
  clickable version, `.plate-sm` the control-size one, `.plate-well` the
  recess a picture sits in, `.plate-edge` for panels whose content covers
  their own background; `ForgedPanel` is the linked card on the same
  surface. Since 23 December 2026 (round 22, the owner: take the generated
  look off) nothing on the public site glows: no blue washes on the bands,
  no gradient border, neon edge or light that follows the pointer on a
  card, no glass on the closing band, no coloured halo under an icon, no
  lift on hover. Elevation on navy is a lighter face. Do not hand-roll
  `border border-white/10 bg-white/[0.04]` beside it.
- **One type scale**: `t-display`, `t-h1`, `t-h2`, `t-h3` in
  `app/globals.css`. Do not add a new `text-[clamp(...)]`; there were eight of
  them once and the interior pages shouted louder than the front page.
  Below them the text is Tailwind's 12, 14, 16 and 18 on line heights of
  the 4px grid (31 December 2026): no 13, 15 or 17px text, no
  `leading-[1.65]`.
- **Semantic tokens, one grid** (31 December 2026, the owner: semantic
  tokens, a 12-column grid, 8-point spacing, layered depth). The `:root`
  of `app/globals.css` names the roles: surfaces, text, lines, the accent
  and the focus ring per surface, the radius steps (4, 8, 12, 16; a
  nested corner is the outer one less the padding), depth
  (`shadow-plate`, `shadow-sheet`, `shadow-ambient`, `shadow-overlay`),
  layers (`z-raised` to `z-menu`; on the public site never a bare
  `z-50`, while the panel and the clock keep their own) and motion
  (`ease-out-soft`, `duration-fast`). A hover written in CSS sits in
  `@media (hover: hover)`, as Tailwind's `hover:` does here: a phone
  keeps the hover of a tap. A chosen state (a compared card) keeps its
  ring under the pointer. Spacing is on 4 and 8 (no `1.5`,
  `2.5` or `3.5` step) except an optical offset that says so. Page splits
  stand on twelve columns with one 48px gutter: a header 6 and 6, `split`
  and the questions 4 and 8, a model page 6 and 6.
- **A list of steps gets a spine; a list of parallel things gets plates.**
  Rows separated by a hairline read as a table, and that is the single most
  common way a section here has looked unfinished.
- **Every mark sits in `<MarkTile>`.** One container, three sizes (sm 36,
  md 44, lg 56). There were seven hand-rolled wrappers once and the set read
  as collected rather than drawn. New marks follow the language in
  `components/CraftMark.tsx`: 1.5 stroke, round caps, one `km-body` surface,
  one brand-300 accent on the part that carries the meaning. A mark is used
  where it tells apart what the words do not (the menus, the categories, in
  and out on the fleet page): a card whose heading names its subject has no
  icon, a page title has none above it, and a step carries its number
  (`StepNode`), not an icon. An icon tile on every card is the generated
  page's first tell (round 22).
- **The makers' marks** (24 December 2026, the owner: the band under the
  hero had no logo, as current sites have): the front page's category
  heading carries Lenovo's, HP's and Dell's own marks
  (`components/BrandMarks.tsx`, Simple Icons paths, recorded in
  `docs/media-licenses.md`), in one colour under "Maskiner fra". Only a
  brand the site carries a model of; never as a partner, customer or
  endorsement, and the footer's trademark line stays. They are not
  `MarkTile` marks and do not go on cards.
- **The knowledge hub's cards turn and lift** (24 December 2026, the owner:
  make /vejledninger 3D, the card under the pointer standing out): the one
  exception to "no lift on hover". `components/TiltField.tsx` (one listener
  for the page, a mouse only) and `.tilt-card` in globals.css: a few
  degrees towards the pointer, a 6px lift with a shadow, the contents a
  step nearer, a soft light at the pointer; the keyboard gets the lift
  without the turn, reduced motion a 3px lift. Not on other pages unless
  the owner asks. The hub's search (`components/HubSearch.tsx`) filters
  the cards the server rendered: a card carries `data-search`, a group of
  cards `data-search-group`, a block that only makes sense whole
  `data-search-hide`; a new card on the hub carries the first or it cannot
  be found. Each topic opens on a lead card, with a cut-out of the owner's
  T480 photographs where one shows its subject (`leadPictures`).
- **Design for 1920 too.** The container is about 1600px wide there. A
  section that is one `max-w-3xl` column on the left leaves half the screen
  empty, page after page; give it `split` (globals.css: heading left, the rest
  right, from lg) or a real second column. Text inside a card is not capped
  at 34em — the card is the measure.
- **Two header rhythms, and no third** (5 December 2026, when eleven pages
  had eleven different gaps). The catalogue pages (`/produkter`, a
  category, `/modeller`, a model page, `/priser`) put the breadcrumb 16px
  under the site header on a phone and 32 from sm, and the title 12 under
  it, so the products come early; every other interior page puts it 40
  and 80 under the header (`py-10 sm:py-20` round `PageHeader`) and
  the title 20 under it. The fleet page's photo hero is the one exception.
- **No card alone in a last row.** A shelf of four, five or seven cards in
  three columns left one or two hanging (5 December 2026). A card grid
  whose count varies takes its spans from `lib/fill-spans.ts` (three or
  four to a row, the last row's cards widened to share it); a list beside
  a heading is one column of plates, which holds at one item and at ten.
- **An interior header is split.** `PageHeader wide` puts the heading left
  and the lead right from lg, as /priser and /produkter do; only a header
  that shares its row with a picture stays one column. The legal pages carry
  their clause list in the right-hand column (`LegalContents`).
- **Chrome is a choice, not a default.** An arrow marks the one forward
  action on a screen (a primary button), and ↗ an external link; text links,
  cards and rows carry none. Labels are in sentence case, never tracked
  capitals. A list of things is a sentence ("Lenovo, HP og Dell"), not words
  joined with middle dots; a dot stays only between the values of a spec
  string. On 18 November 2026 the site carried 2,569 arrows, 1,283 capital
  labels and 923 dotted meta strings over 256 pages — the template chrome
  Anthropic's frontend-design skill lists as the tell of a generated page.
- **Design for the phone.** Every graphic idea must exist at 390px. The
  process section had a spine on desktop and `hidden lg:flex`, so the whole
  argument of the section was invisible to most readers.
- **Blue is the action; nothing else wears it** (rounds 25 to 27, 23
  December 2026). A chosen chip, view, tab or market switch is a lighter
  face with a brighter edge, not the button blue; no card is tinted blue
  to stand out, and no note has a coloured stripe down its side. Onward
  links ("Videre herfra") are `.onward`, a list under hairlines, never a
  row of pills. A tick marks what is checked, tested, accepted or
  included; any other list takes `.dash-list`. Numbers in a list are
  `StepNode`, at `sm` inside a panel. A card ends where its content does
  (`self-start`) rather than stretching to hold empty space, and a light
  `.sheet` answers the pointer only when it opens or links. Motion
  switches content by a short fade, never a 3D turn.

## Pictures of machines are photographs

Since 28 November 2026 no interior page shows a generated or rendered
machine: the owner's rule is that a laptop on this site is a real one.
Articles use `lib/guide-photos.ts`; the other pages use the owner's ThinkPad
T480 set and licensed photographs. Where no real photograph of the subject
exists, the page has no picture. **The front page is the exception the owner
made:** its hero scene and its four category cards stay as they are — do not
change the front page's pictures without the owner asking. **The fleet
page's header is the second exception** (2 December 2026): the owner called
the real photographs there amateur and then ugly, and chose a generated
picture, `public/cards/fleet-scene.webp`, the fleet room that stood there
before 28 November. It fills the right of the header from lg and fades into
the navy, so no text sits on it. **The sell page's process pictures were a
third until 10 December 2026**, when the owner, seeing them on the live
site, called them artificial and unprofessional, and they went. The owner's
real T480 photographs took their place that day, on a lit navy and then on
a lit turntable; on 11 December the owner called that section "no good" and
asked for it to match the site; it stood without a picture for a few hours.
**On the morning of 11 December 2026 the owner, in commits of their own,
made the sell page and the repair page exceptions too:** the sell page's
header carries `public/buyback-fleet.webp` beside the heading, its four
steps numbered below (`components/BuybackJourney.tsx`), and the repair
page carries the workshop pictures in `public/repair-studio/`, which its
own alt text calls illustrations. Those are the owner's choices; leave
them unless the owner asks. Elsewhere no interior page takes a generated
machine. The interactive 3D
model on /maskinen is a model, not a photograph, and stays; the fleet
rollout's 3D laptop went on 2 December 2026 (the owner called it
ridiculous) and the rollout is a spine of five steps (`FleetRollout`).
Licences and sources are in `docs/media-licenses.md`.

## Card artwork (the front page only)

The renders below appear on the front page's category cards and nowhere else
in public, except fleet-scene in the fleet page's header (above); the admin
layout uses one as its background. `npm run build:cards`
makes `public/cards/*.webp`.
Two pipelines, one set:

- **cat-laptops** is a crop of `public/hero/scene.webp` (`scripts/build/cards/`).
- **cat-desktops, cat-monitors, cat-fleet, exploded, fleet-scene** are
  path-traced with Blender's Cycles in the hero photograph's own room — stone desk, the hero's blue-hour
  view in the window, warm key from the left (`scripts/build/cards-cycles/`).
  Needs the `bpy` wheel in `/opt/bpyenv` (install line at the top of its
  `render.mjs`); a full render is about seven minutes a card on four cores.
  They were rasterised by three.js until the row sat under the hero with one
  photograph and three renders, and the renders lost: not because of the
  models, but because a rasteriser gives no bounced light, no reflection of
  the window and no lens. That pipeline is gone; git history has it.

`scripts/build/check-cards.mjs` measures ratio, exposure, highlight warmth and
local contrast against `design/art-direction/cards-brief.md`. Read the brief
before changing them. View a Cycles render as 8-bit (the webp), never the
16-bit PNG: the image viewer here posterises 16-bit and it looks like denoiser
blotching when it is not.

## Git

Work on `claude/nextjs-14-scaffold-qycd1n`. `git push -u origin <branch>`.
No pull request unless asked.
