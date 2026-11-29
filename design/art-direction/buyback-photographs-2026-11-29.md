# Approved photographic selling sequence

Reading this as a targeted B2B service-page update for company equipment sellers,
preserving Kestro's navy/cobalt identity, Jakarta type and short enquiry journey.
Design variance 6, motion intensity 3, visual density 2. Existing Next server
components and scoped CSS supply the interface; native radios own selection.

## Scope and prior audit

The owner rejected the plain grey 3D hardware and asked for realistic images,
then approved saving and applying the generated set. The screenshots, active
BuybackJourney source, four final images and material-refinement history were
inspected. Preserve H1, metadata, language routes, legal/consent text, existing
form and conditional assessment, collection, data-erasure and payment terms.
The homepage, catalogue, navigation and private panels are outside this change.

The final images retain the ThinkPad family cues, navy photographic studio and
soft upper-left light. A macro candidate with incorrect key legends was rejected.
The packing material was refined twice for a calmer paper surface. The images
are illustrative AI-generated scenes, not documentary customer photographs or
exact hardware-configuration evidence. The last image shows ready packaging;
it supplies no payment or erasure evidence. Provenance and hashes live in
`docs/buyback-photographs.md`.

## Full review

| Category    | Evidence inspected                                                             | Result                                                                                        |
| ----------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| Typography  | Existing H1/type classes, word choices, active title/body and caption          | Brand scale retained; no new display font or long copy                                        |
| Surfaces    | Four selected WebPs, all source dimensions, studio edges and packing clearance | A shared 4:3 frame contains the entire images; no cover crop or cutout padding                |
| Animations  | CSS selection and fade rules                                                   | Short interruptible opacity transition only; no rotation, parallax, autoplay or wheel capture |
| Icons       | Component markup and approved raster assets                                    | No extra icons, numbered step markers, counters or overlays                                   |
| Performance | Asset sizes, eager loading, same-image tiny previews and imports               | Four WebPs total 484,254 bytes; no Three runtime or GLB is imported by this section           |

| Severity | Location                        | Before                                                   | After                                                                     | Why                                                                   |
| -------- | ------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| HIGH     | Hero visual                     | Owner-rejected grey model                                | Four approved photographic-style illustrations                            | Use the requested visual material                                     |
| HIGH     | Image and explanation selection | Renderer kept a separate playback state                  | Native checked state selects both image and copy in CSS                   | Preserve synchronisation and no-JS operation                          |
| MEDIUM   | Photo frame                     | Renderer-specific aspect ratios and cutout padding       | One 4:3 contain frame                                                     | Avoid clipping the open mailer lid and changing layout between stages |
| MEDIUM   | Loading                         | Image candidates could be requested only after selection | Eager delivery, first-image priority, tiny previews of each actual source | Keep fast selections readable on a cold connection                    |
| MEDIUM   | Description                     | Real-photo fallback and renderer-specific caption        | Always-visible AI illustration disclosure and accurate individual alts    | Avoid presenting invented scenes as stock or transaction evidence     |

## Verification boundary

Source formatting, TypeScript, media inventory and all 16 targeted photo
contexts passed against the production preview. The initial helper's Danish
plural mismatch was corrected; script-disabled contexts now poll the same
computed-state predicate from Node rather than rely on an inactive in-page
timer. Application styles and animation timing were not changed for tests.
The targeted helper checks actual decoded distinct image content, correct sources,
native keyboard/touch/no-JS changes, rapid reversals, constant frame layout,
reduced motion, saved data, 200% text, tap targets and the real enquiry fragment.
Visual browser inspection covered all four Danish desktop photographs, Danish
and English 390px layouts, and the English desktop equipment and packing views.
Every source decoded at its authored resolution and remained inside the frame.
The complete production `npm run verify` gate passed on 29 November 2026
(exit 0), including all 16 photo contexts, the 190-page public inventory,
321 security checks, synthetic admin workflows and staff workflows against
a local Postgres fixture. No real enquiries, mail or employee data were used.

No claim of conversion uplift, exact inventory representation or a perfect
subjective score is made. Physical iOS and screen-reader device testing are not
part of the local Chromium verification. Live release checks compare the
production commit and all four delivered file hashes with the approved set.
