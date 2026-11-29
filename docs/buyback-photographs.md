# Sell-to-us photographic process illustrations

## Approved use and disclosure

On 29 November 2026 the owner approved applying the selected four realistic
process images to the sell-to-us explanation (`/saelg-til-os` and its English
equivalent). This is a narrow, explicit exception to the existing interior
machine-photography rule. It does not authorise generated product catalogue,
article, repair or other machine photographs, or a change to the global policy.

These assets are **AI-generated photographic-style process illustrations based
on owner-supplied ThinkPad T480 model references**. They are not unmodified real
photographs, documentary customer images, actual inventory, an exact individual
unit/configuration, Nordic keyboard proof, evidence of inspection/data erasure,
or confirmation of an offer, collection, payment or completed transaction.
Keep that distinction visible beside the sequence. The pictured cardboard and
foam are illustrative examples, not a claim about Kestro's actual packaging or
certified handling procedures. Relevant actions and agreed terms stay in text.

## Selected assets

All four WebPs are **1448 × 1086** (4:3), copied without re-encoding or editing
from the owner's selected final delivery pack. Total size: **484,254 bytes**.
All eight PNG/WebP source hashes and lengths were checked against that pack's
`manifest.json`; each installed WebP matches its selected source byte for byte.

| Website asset                          | Selected source      |   Bytes | SHA256                                                             |
| -------------------------------------- | -------------------- | ------: | ------------------------------------------------------------------ |
| `/buyback-photographs/equipment.webp`  | `01-equipment.webp`  | 116,404 | `d6b27ec9aaca81462f8c883b9a11d0b3471a1d0a9d1d5f005dcf9df65589cb69` |
| `/buyback-photographs/assessment.webp` | `02-assessment.webp` | 117,272 | `63eda8fb9973507947228c293a67cd804a7f6265a98724e7c22ce86fbc97d04a` |
| `/buyback-photographs/packing.webp`    | `03-packing.webp`    | 161,158 | `a2aa479693ee3608dff55043576005eba7ddf07b21116032c124733bfc0a2e39` |
| `/buyback-photographs/ready.webp`      | `04-ready.webp`      |  89,420 | `2dde45f0f8c72f584a5b07a7df81bedbc68df77e38c9b317cc015624e0ac2c01` |

Selected pack, including full-resolution PNG masters and its manifest:
`outputs/buyback-realistic-2026-11-29/final/` in the original workspace. The
website consumes only the four WebPs in `public/buyback-photographs/`.

## Sources and generation history

Created on 29 November 2026 with the built-in OpenAI `image_gen.imagegen` tool,
using edit mode and local references. The complete supplied prompt set,
including base prompts, material-only refinements and the excluded variant's
reason, is preserved unchanged in
[`buyback-photographs-prompts.json`](buyback-photographs-prompts.json).

- **Equipment:** `public/thinkpad-t480-4.jpg`, the existing owner-supplied
  front three-quarter photograph. The generated edit replaces its white
  background with a restrained navy studio and its red promotional screen with
  a quiet blue abstract wallpaper. This is not the untouched source photograph.
- **Assessment:** `public/thinkpad-t480-2.jpg`, the existing owner-supplied rear
  three-quarter photograph, with the equipment image as a lighting/material
  reference. It illustrates exterior condition, not a diagnostic operation.
- **Packing:** generated from the selected equipment and assessment images. It
  depicts a closed example device in an open, foam-lined corrugated mailer.
  The final selected version refines only the cardboard's paper texture.
- **Ready:** an edit closing the same illustrated mailer, followed by a
  cardboard texture refinement using the final packing image for continuity.
  It depicts a package ready for collection, not a payment receipt or delivery
  confirmation.

The original owner-supplied JPGs remain unchanged. No manufacturer or retailer
photograph was newly downloaded. No third-party Creative Commons licence is
asserted for these generated derivatives. The rejected keyboard macro is not
included among the four selected website assets.

## Earlier alternatives retained as archives

`public/models/buyback-studio.glb` and the three still-lifes under
`public/buyback-journey/` remain in the repository as earlier design alternatives;
they are not the active sell-to-us imagery in this revision. Their historical
provenance remains in `buyback-3d-scene.md` and `buyback-journey-artwork.md`.
No older asset was deleted or relabelled as a genuine photograph.

## Inventory workflow

The standard `node scripts/build/admin-media.mjs` generator adds these files to
`lib/admin-media.json`. Its `--check` mode verifies the generated inventory
against the actual public image files; do not hand-edit the inventory or omit
archived images that are still present on disk.
