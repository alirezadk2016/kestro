# Equipment first: revising the selling story

**Rejected prototype, not published:** the owner subsequently rejected the
surrounding signs and numbered controls. Current direction and verification
are in `buyback-studio-2026-11-28.md`. This file retains the earlier critique.

## Brief, scope and baseline

Full review of BuybackJourney on the established Danish/English sell-to-us
routes. Next 15 server component, scoped CSS module, existing Tailwind/type
system, native radio state. Preserve the homepage, shared navigation, form
fields/endpoint, existing H1/metadata/canonical/hreflang and legal/data answers.

The owner rejected the published four-picture deck: real laptop, stationery,
empty carton, folio. Its mechanical verification passed, but its product
relevance and creative quality did not meet the brief. That rejection is the
design baseline, not an invitation to add another shadow to the same deck.

Design read: a company selling equipment should follow that equipment through
assessment and handoff, then see value return. Navy/cobalt Jakarta identity;
open photographic scene and purposeful material depth. Variance 7, motion 6,
density 3; native CSS aesthetic, not an imitation of an official design system.

## Narrative and source integrity

1. The company's equipment: real T480 model photo, model/quantity/condition.
2. Assess the same device: age, quantity and condition; no fabricated offer.
3. The same device moves to Kestro with an occupied transport support. The
   erasure note says before resale; documentation remains subject to agreement.
4. Equipment remains at Kestro. A reciprocal payment path and `kr.` token
   explain value returning under agreed terms; no amount, bank, receipt or
   transaction confirmation is invented.

The persistent image is `/thinkpad-t480-2-cutout.webp`, the existing owner
photograph, displayed without manufactured rotations or regenerated hardware.
It shows the rear three-quarter lid and ports, not a Windows desktop. The
ground, route, inspection bracket, transport support and value token are CSS
process graphics, openly labelled as an illustrated process. No new raster
assets, generation credits, animation package or client JavaScript are added.
Old generated stationery/box assets remain archived, not referenced here.

## References: what was actually borrowed

- [AirPortr workflow](https://dribbble.com/shots/24855565-Web-3D-logo-animation-for-AirPortr-Booking-Website): the creator describes pickup, transport and check-in. Relevant lesson: follow an object through meaningful handoffs.
- [Zajno Space Pollution case study](https://dribbble.com/shots/25914349-Case-study-Educational-Website-on-Space-Pollution): a single protagonist, close-to-wide framing and reducing clutter.
- [Zajno cassette concept](https://dribbble.com/shots/25961667-Retro-Futuristic-Website-Concept-for-a-Cassette-Player): the product and material detail carry the visual story. This is an art-quality reference, not evidence that moving a flat image recreates full 3D.

The linked Awwwards gallery could not be fetched during this iteration. No
claim is made of watching inaccessible animations. None of the source artwork
or site code was copied. The implementation is a photographic spatial story,
not a WebGL reconstruction of the laptop or an Awwwards-level certification.

## Review rounds

- Published deck: rejected by owner for relevance and creative execution.
- Round 1: persistent front photo, orbit and plinths. Independent still-image
  review put visual finish around 6/10: flat dated desktop, UFO-like plinths,
  unnecessary ghost type, annotation covering hardware on mobile. Not shipped.
- Round 2: rear three-quarter real photo, quieter straight handoff ground,
  occupied transport support, unobscured annotations, currency rather than an
  app-like payment badge. Restored mobile explanation/CTA before illustration.
- Final compacting: shortened lead to the actual buy-used-equipment proposition
  and reduced mobile gaps so practical copy/action do not consume the viewport.

## Full interface review

| Category    | Evidence inspected                                                                                                           | Result                                                                                                          |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Typography  | DA/EN H1, short lead, four labels, active explanation, scene notes and captions; 320–1920 widths and 200% text in regression | Brand scale retained; no new display scale; text reflow via rem container query                                 |
| Surfaces    | Old published deck, round 1 desktop/payment/mobile, round 2 rear-photo scene/payment/mobile                                  | Removed disconnected framed still-life and plinths; photo grounded by contact shadow and handoff support        |
| Animations  | Native selection of each phase, 950ms equipment transform; actual device transition at 10% and rapid retarget in helper      | One persistent object, no spins/idle loop; value token is a finite entrance; reduced motion removes transitions |
| Icons       | Existing Lucide at 1.5 stroke, current brandTile source, native focus and selected markers                                   | Consistent family; genuine brand geometry reused; equipment image and words carry the message                   |
| Performance | Production build, component boundary and image identity tests                                                                | One existing priority image, zero additional client state/library/render loop; no asset swapping                |

| Severity | Location                              | Before                                                | After                                                                                     | Why                                                                       |
| -------- | ------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| HIGH     | BuybackJourney.tsx visual             | Laptop replaced by stationery, empty box, folder      | Persistent equipment photo with contextual assessment/handoff/payment                     | The previous sequence did not explain the actual service                  |
| MEDIUM   | BuybackJourney.module.css scene       | Rotating picture-plane deck                           | Open ground, device translation, handoff and reverse value route                          | Depth now describes the workflow instead of decorating a slideshow        |
| MEDIUM   | Visual image and shadow               | Flat front Windows desktop on coin-like plinths       | Real rear three-quarter photograph, tighter contact shadow and occupied transport support | Better physical continuity without pretending a photograph is a 360 model |
| MEDIUM   | Mobile scene annotations              | Opaque assessment card obscured the device            | Notes occupy reserved upper scene space; enlarged-text notes reflow                       | Preserve device visibility and readable information                       |
| MEDIUM   | Mobile layout                         | Selected explanation and CTA below whole illustration | Explanation and enquiry action immediately after native choices; shorter lead/gaps        | The seller can read and act before scrolling through the artwork          |
| LOW      | Decorative stage type/payment surface | Giant redundant ghost headings and app-like badge     | Removed ghost headings; finite currency token attached to reciprocal path                 | Less unrelated visual chrome and a clearer payment cue                    |

## Considered and rejected

| Candidate                                             | Reason rejected                                                                                  |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Generate new hardware photographs                     | Conflicts with the owner's genuine-machine-photo rule and previous concern about artificiality   |
| Spin/morph between unrelated laptop angles            | A flat photo cannot supply unseen geometry; this recreates the earlier fake rotation             |
| Add more stage cards, empty packaging or certificates | Repeats the rejected symbolic direction; certificates/amounts would introduce unsupported claims |
| Autoplay or wheel capture                             | Slows reading, interferes with normal navigation and is unnecessary for four direct choices      |
| Claim a new aesthetic score of 10                     | Functional verification does not establish subjective design quality or user acceptance          |

## Verification and boundaries

`npm run verify` is the required release gate. The helper verifies persistent
photo/node identity, meaningful stage positions, identical device position in
collection/payment, reciprocal payment semantics, native keyboard/touch,
no-JavaScript, reduced motion, both languages, 320/390/1440/1920 widths,
200% text, actual 10% device motion, interruption and the real enquiry anchor.
It never sends an enquiry.

Headless Chromium can leave finite CSS animation clocks suspended in a
script-disabled context. Only the no-JS test capture fast-forwards finite
animations using Playwright's documented screenshot option; all final physical
position, identity, geometry and native-control assertions remain. Normal
motion and interrupted-motion cases run at their actual speed.

The pre-existing shared header's 200%-text action-row overflow remains outside
this section. No physical iOS GPU, VoiceOver/NVDA session, conversion uplift or
cinematic full-3D quality is claimed. Final release result is recorded below
after the complete gate and live version check.

Release verification: pending full gate.
