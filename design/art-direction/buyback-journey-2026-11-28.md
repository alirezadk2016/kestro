# Buyback: four clear steps, one spatial picture stage

**Superseded after owner rejection:** the document/box/folio deck passed its
technical checks but failed the requested visual relevance and creative brief.
Current direction and review are in
`buyback-equipment-story-2026-11-28.md`; this record describes the prior release.

The owner supplied `/saelg-til-os` and requested a simple, highly polished 3D
picture sequence that explains selling used business equipment. Scope is this
page's introductory and process sections only. The homepage worktree is not
part of this change. Preserve shared shell, existing H1, metadata, URLs, form
ID, legal notice, data-erasure answer and actual contact submission behaviour.

## Design read

A B2B service introduction for a company's equipment seller: Kestro navy and
cobalt, genuine hardware, cool material light and a user-controlled spatial
picture stage. Variance 7, motion 5, density 3. Native CSS and the existing
Next/Tailwind system; no new animation library, WebGL or browser-only content.

The 1440 × 900 live baseline has a 640px hero, process starting at y721 and
enquiry heading at y1951. A single T480 picture says nothing about the process.
Four static explanatory columns below delay understanding, duplicate number
and mark treatments, and make the first composition feel like empty space.

## Decisions

- Combine introduction and explanation; keep all four choices visible.
- Native radio choices control matching image and text in CSS, including
  keyboard and no-JavaScript use. No autoplay, wheel capture or drag-only UI.
- Four steps: describe equipment, review assessment, agree collection/data
  erasure, payment under agreed terms. All headings and descriptions are SSR.
- Real owner-supplied T480 in step one. No generated/rendered machine anywhere.
  The other pictures are explicitly conceptual document/box/folio scenes, not
  photographs of transactions, Kestro premises, certificates or actual receipts.
- A single 3D deck with structural backing plates and soft physical shadow;
  picture planes move in depth on selection. No rotating laptop or idle loop.
- A persistent selected state and step position accompany movement. Disable
  transitions/depth under reduced motion. Touch controls at least 44px.
- Concise lead and active explanation; existing detailed answers stay below.
- One existing native link reaches `#saelg-formular`; no new lead submission
  endpoint and no changes to ContactForm. Its no-JS email fallback remains.

## References requested by the owner

The owner added Awwwards' 3D gallery and Dribbble's 3D website collection during
implementation. The galleries and these specific examples were inspected:

- [MyTech Upgrade: four rooms with explainer panels](https://www.awwwards.com/inspiration/scroll-walk-through-four-rooms-each-with-an-explainer-panel-mytech-upgrade): sequential spatial storytelling, one clear step per scene.
- [Sendoso 3D by Vedant Hegde](https://dribbble.com/shots/26613831-3D-Animation-For-Sendoso-com): tangible packaging, physical shadows and coherent object materials.
- [Cassette-player concept by Zajno](https://dribbble.com/shots/25961667-Retro-Futuristic-Website-Concept-for-a-Cassette-Player): a single focal object, generous negative space and deliberate material detail.

These inform hierarchy, depth and lighting, not copied artwork, site code or
branding. Kestro keeps its genuine hardware photograph and simpler native
controls. All new scene artwork is original, with prompts recorded separately.

## Rejected candidates

Generated hardware conflicts with the owner's current photo rule. Full spins
make photographic machines look fake. Autoplay obscures reading and requires
pause controls. Fake amounts, paid receipts and secure-erasure certificates
would imply facts the project has not established. A scroll-pinned animation
would make an otherwise short sale explanation harder to navigate on phones.

## Review and delivery gate

Inspect typography, surfaces, animation, icons and performance over every
selection. Check 320/390/1440/1920, English/Danish, short screens, enlarged text,
no JS, reduced motion, keyboard, native form anchor and image decoding. Run the
full `npm run verify` gate before publishing and confirm deployed commit/live
selection. Record any remaining limitations rather than claiming perfection.

## Iterative review record

Full review of the requested section, implemented in existing Next server
components, native CSS and Tailwind. Shared shell, contact submission and
unrelated pages were inspected only by their existing regression gates.

| Category    | Evidence inspected                                                                         | Result                                                                                |
| ----------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| Typography  | Danish/English copy, H1/H2/H3 outline, phone ordering, relative type sizes                 | Shortened lead and explanations; visible labels retained in accessible names          |
| Surfaces    | Real T480, all three new still-lifes, desktop/phone screenshots, backing planes            | Coherent single deck, photo kept complete, process images labelled                    |
| Animation   | Native selections, CSS projection/flattening review, transition visibility, reduced motion | Perspective applied directly to picture parent; outgoing visibility aligned with fade |
| Icons       | Original mark/number repetition, four new controls and existing primary button             | One numbered spine and one forward action; no extra icon family                       |
| Performance | RSC source, asset dimensions and weights, content/image inventory                          | No new client JS, renderer, timer or dependency; 185,216 bytes of new WebP artwork    |

| Severity | Location                  | Before                                                     | After                                                                             | Why                                                                  |
| -------- | ------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| MEDIUM   | Sell-to-us hero/process   | A 640px machine picture followed by a separate explanation | Introduction and four selections in one composition                               | The seller sees the route before committing to a long scroll         |
| MEDIUM   | `BuybackJourney` copy     | Long paragraphs, condition absent in step one              | Model, quantity, age, condition and availability; one short explanation per stage | Matches the information the enquiry actually needs                   |
| MEDIUM   | Picture sequence          | One static image for the entire process                    | One real device photo plus three original material scenes                         | Distinguishes the four decisions without false transaction evidence  |
| MEDIUM   | Stage controls            | Static four-column list                                    | Native radio choices with selected colour, position and matching picture/text     | Mouse, touch, keyboard and no-JS users share the same journey        |
| MEDIUM   | Phone ordering, round one | Active explanation after the full picture                  | Active explanation immediately after choices                                      | A seller sees the meaning of a selection without another long scroll |
| MEDIUM   | `.pictures`               | Perspective only on grandparent with flattening in between | Perspective on the immediate picture parent                                       | The picture plane's Z movement is visibly projected                  |
| LOW      | Outgoing figure           | Visibility persisted after the opacity fade ended          | Visibility ends with the fade                                                     | Avoids briefly exposing invisible outgoing content                   |
| MEDIUM   | Relative typography       | Fixed pixel values on new captions/body                    | Rem values; enlarged text and wrapping measured                                   | Text-size preferences affect the whole new interface                 |
| LOW      | Old global buyback CSS    | Fixed hero height, absolute photo and nested width caps    | Scoped component CSS; remove only obsolete buyback selectors                      | Prevents old layout rules constraining the new composition           |

Round-one local checks passed 12 of 14 scenarios. The two 200% text scenarios
revealed a pre-existing shared mobile-header overflow: at a 390px viewport,
the enlarged header's quote/search/menu actions extend to x637. Journey
regions remained within the viewport. This is outside the requested section;
the new regression helper retains whole-document overflow checks at normal
sizes and separately measures every visible journey text rectangle, including
the H1, at 200%. It also confirms those font sizes really double. This is a
documented boundary, not a claim that the entire site supports enlarged text.

Round two reduces mobile section height from 1041 to 971px and moves the
selected explanation to y558, before the picture at y677 (390 × 844). All four
choices are visible before the picture. At 1920px there is no horizontal
overflow and the picture-parent perspective computes to 1300px. Danish and
English selections were visually inspected in the built production preview.
At 1440px, the first composition and enquiry heading are approximately 441px
closer together than the original separate hero/process arrangement.

No conversion or engagement uplift is claimed: those require visitor research
or analytics. VoiceOver/NVDA on physical devices and physical-phone GPU quality
have not been independently verified. The contact form still requires JS for
submission and retains its existing no-script email alternative.

Final full verification completed with exit 0 on code commit `e10ba5d`:
`npm run verify` passed all checks, all 14 native-journey scenarios, 236 security
checks and every synthetic admin-fixture interaction. The inventory covered
190 sitemap pages, 436 route/query targets, 24,822 links and 75 used images.
The installed-app and existing catalogue, pricing, education and navigation
regressions passed on the same build. Test interactions delivered no mail.

**Verdict: Approve the requested buyback section.** No actionable finding
remains in that scope. Physical-device VoiceOver/NVDA and real iOS GPU behaviour
are not independently verified; the pre-existing shared-header enlarged-text
overflow remains outside this change and is documented above. This verdict
does not assert a perfect or fully audited website, nor a conversion uplift.

Focused round-two checks passed for all eight Danish/English enlarged-text
selections. H1 30px became 60px, captions 13px became 26px and body 14px became
28px; the H1 and main CTA stayed within the 390px viewport. Actual picture
transitions were also inspected at 10% speed and interrupted repeatedly;
checked input, visible picture and explanation settled on the same index.
The short explanation crossfade was retained: its overlap is bounded to the
transition and no content remains doubled in a settled state.

The inherited installed-app verification assumed a bundled browser and that
headless browsers never send native install offers. On this Windows setup,
system Chrome is available and can send such an offer. The test now uses the
same resolved executable for both of its launch paths, and controls native
prompt timing only inside its temporary test profile. All actual CDP
installability, controlled prompt, offline, private-cache and iOS assertions
remain intact. The isolated installed-app smoke then passed with zero failures.
No production app or service-worker behaviour changed for this test correction.

References: [animation performance](https://web.dev/articles/animations-guide)
and [user control of motion](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html).
