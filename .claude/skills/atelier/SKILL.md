---
name: atelier
description: >-
  Atelier (آتلیه): the graphic-design review and redesign method for
  kestro.dk, on the phone and the desktop. A senior graphic designer's eye
  in a loop: photograph every template at 390, 1440 and 1920, ask "what is
  wrong with this screen?", write ten reasons it can be better, fix them,
  photograph again, and do it at least three times. Hierarchy, grid,
  spacing rhythm, type, colour, surfaces, imagery, components, motion and
  the quiet signs of luxury, measured by scripts as well as seen. Use it
  for any visual work on this site: a design review, a design bug, a
  redesign, "make it luxurious", "make it look professional", layout,
  spacing, sectioning, typography, colour, a page that looks unfinished,
  phone or desktop. Use it whenever the owner says atelier, آتلیه, طراحی,
  گرافیک, لوکس, حرفه‌ای, باگ طراحی, بازبینی طراحی, "از دید طراح", or asks
  for a page to look better.
---

# Atelier (آتلیه)

The site is judged in the first second, before a word is read. This skill
is how that second is designed: one method, the same on every template,
with the site's own rules (CLAUDE.md, "Design") as the brief it may not
break. It was written on 9 December 2026 at the owner's request: a review
from a graphic designer's point of view, bugs found and fixed, a new design
where the old one fails, luxury, phone and desktop both, and the loop below
run at least three times.

Report to the owner in **Persian**. Site copy stays Danish and English.

## Verbs

| Say | What happens |
| --- | --- |
| `atelier review [templates]` | Shoot and inspect, read every sheet, return the ranked list of what is wrong. No edits. |
| `atelier round` | One pass of the loop below: the question, ten reasons, the fixes, the proof. |
| `atelier run` (default) | Three rounds or more, then verify, commit, push, report. |
| `atelier page <template>` | The loop on one template until its ten reasons run dry. |

## The loop (the owner's rule: at least three times)

Each round:

1. **Shoot.** Serve the current build (`npx next start -p 4411`) and run
   `node .claude/skills/atelier/scripts/shoot.mjs http://127.0.0.1:4411 <scratchpad>/atelier/rN`
   and `inspect.mjs` with the same base. Shoot after the fixes of the round
   before, never from memory.
2. **Ask.** For every template, read `sheet.png` (desktop beside phone) and
   ask in writing: *what is wrong with this screen?* Look with the lenses in
   `references/lens.md`, in their order, and open a screen tile where the
   sheet hints at something. Read inspect's findings against what you saw:
   a script finds what the eye forgives, the eye finds what no script can.
3. **Ten reasons.** Write ten reasons the site can be better, ranked by
   what a reader notices first. Each names the template(s), the lens, what
   is wrong, and what it should be. Not ten reasons on one page: ten across
   the site, the worst first, and a reason that repeats on many templates
   counts once and is fixed in the component. A later round never repeats
   an earlier reason as if it were new; log them in `references/rounds.md`.
4. **Fix.** In the component or the token, never page by page when the
   fault is shared. Inside the site's rules (`references/kestro.md`). A
   redesign keeps the content, the routes, the headings and the facts; it
   changes how they stand on the screen.
5. **Prove.** Shoot the touched templates again at 390 and 1440 (and 1920
   where width was the fault), look at them, and write the before and after
   into `references/rounds.md`. A fix that is not looked at is not done.

Then the next round, with fresh eyes on the new screenshots. Stop after
three only if the fourth would find nothing worth a reader noticing.

After the last round: `npm run verify` (stop the 4411 server first; verify
serves on 4173), commit with `Page-Dates: skip` (a design pass changes how
pages look, not what they say), push, confirm the deploy, report.

**Read the gate by its exit code, not by searching its log.** Run it as
`npm run verify > log 2>&1; echo "verify exit $?" >> log` and ship only on
`verify exit 0`. Its browser checks print a failure as `N failure(s):` and
the later stages keep running, so a log that ends with every stage
"passed" can still be a failed gate: on 9 December 2026 one stale count in
`scripts/verify/admin.mjs` failed seven runs in a row, read as passes
because the search was for "failed".

## Traps the rounds found

- **Shoot from a fresh `npm run build`, never after verify.** Verify's
  fixture servers regenerate pages into the same `.next`, and the local
  server then shows a test person on /kontakt and fixture photographs.
- **Pushing the working branch deploys production.** Vercel builds this
  branch as the live site, so a push is a release: push only after
  `verify exit 0`. On 23 December 2026 a push ahead of the gate put a
  gallery the gate then failed on the live site for 25 minutes.
- **Before changing a shape the gate measures, grep the checks for it.**
  A frame's ratio, a step's number format and a section's class names are
  asserted in `scripts/verify/`; change the check in the same commit, and
  only to the new form of the same promise.
- **A full-page screenshot can lie.** Card prompts shown only on touch
  (`@media (hover: none)`) were missing from the phone sheets and the cards
  looked half empty. Before calling space empty, shoot the element itself.
- **Measure in characters, cap in `em`.** `ch` in Plus Jakarta Sans is far
  wider than an average letter: 68ch let 100 characters through. About
  40–44em holds a line near 75–85 characters.
- **A focus ring belongs to its surface.** Brand-600 is 2.3:1 on the navy
  and fails; the default ring is brand-300 on navy and brand-600 on the
  light sections (`globals.css`).
- **Check the open states:** menus, disclosures, focus, the phone drawer.
  The plainest surface on the site was the product menu, which no sheet
  shows because it is closed when the page is photographed.
- **The panel and the time clock are pages too.** They need their test
  servers and data to be seen: the panel's fixture with a signed session
  (`shoot.mjs --cookie`), the clock's PGlite fixture seeded through the
  panel's own forms, then `--urls` or a script that signs an employee in.
  `inspect.mjs` takes the same `--urls` and `--cookie`. An empty fixture
  shows empty states and hides every layout question.
- **In the panel, cap a paragraph with a `max-w-` class.** The shell sets
  `max-width: none` on every `<p>` whose class has no `max-w-`, so a cap
  in a CSS module computes to `none` and the line runs on (round 6).
- **A class that renders as `undefined` is a bug, not a style.** An object
  imported from a `"use client"` module into a server component arrives as
  a reference, not the object; the plan's colour dots were invisible for
  that. Probe the computed style of anything that looks missing before
  drawing it again.

## What luxury means here

Luxury on a B2B site is **restraint made exact**: fewer things on the
screen, each one placed on purpose, with air around it and nothing
misaligned. It is never gold, glass, gradients on text, drop shadows on
everything, italic serif emphasis, badges, or more decoration. In order:

1. **Space.** Generous, consistent vertical rhythm; a section breathes.
2. **One focal point per screen.** The eye knows where to land first.
3. **Alignment to the pixel.** Shared left edges, shared baselines.
4. **Type that holds.** One family, four steps, tight display leading,
   balanced headings with no orphan, a measure the eye can run.
5. **A quiet palette.** Navy, white, one blue accent where it means
   something. Contrast high enough to read, low enough to rest.
6. **Material.** Surfaces with light on them (`.plate`), concentric radii,
   hairlines for structure, shadows only for elevation.
7. **Real photographs, treated alike.** Same crop logic, same outline,
   same corner; no picture rather than a weak one.
8. **Details that reward a second look.** Tabular numbers, optical
   alignment of icons, a focus ring designed rather than defaulted.

## Files

| File | Read when |
| --- | --- |
| `references/lens.md` | Every round. The ten lenses, what to look for, thresholds, and how each is fixed here. |
| `references/kestro.md` | Before any fix. The site's design system and the rules a fix may not break. |
| `references/rounds.md` | Before a round (what earlier rounds found) and after it (log yours). |
| `scripts/shoot.mjs` | Screenshots and the desktop-beside-phone sheet per template. |
| `scripts/inspect.mjs` | Measured findings: edges, orphans, measure, rhythm, lonely cards, empty halves, images, taps. |
| `scripts/templates.json` | One URL per template. A new template is added here the day it is made. |
| `scripts/tells.mjs` | The generated-page tells from `frontend-design` (measure over 80, an accented word in a heading, capital labels, appended arrows, middle dots, monospace labels, numbers on what has no order, entrances, palette, one shadow) and the copy tells from `copywriting` (contrast reveals, negation lists, question and colon reveals, em dashes in short copy, banned words), Danish and English. Every round, beside `inspect.mjs`. |
| `scripts/webapp_check.py` | The `webapp-testing` run: every template in both languages at 390 and 1440, console errors, failed requests, the language switch, both menus and the contact form's validation. How to run it is in its first lines and in CLAUDE.md. |
