# Buyback: four clear steps, one spatial picture stage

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

References: [animation performance](https://web.dev/articles/animations-guide)
and [user control of motion](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html).
