# Buyback equipment scene

Archived from the active sell-to-us introduction on 29 November 2026 at the
owner's request. The approved photographic process illustrations are documented
in `docs/buyback-photographs.md`. The GLB remains available for compatibility.

## Purpose and provenance

`public/models/buyback-studio.glb` is a purpose-built interactive 3D model of
generic business hardware and illustrative protective packaging. It is not a
photograph, an exact Lenovo/ThinkPad model, a stocked device, evidence of
Kestro's packing procedures, or a certification of data erasure or payment.
Keep the visible model/illustration disclosure beside its presentation. The
existing owner-supplied laptop photograph remains the server-rendered fallback.

The geometry, plain PBR materials, lighting and reversible motion were authored
with Blender 5.2 through the free hosted Higgsfield 3D Jutsu scene tools. No AI
image/video generation, paid generation, GPU rental, external model, external
texture or image wrapped around a proxy mesh was used. The curated catalogue
contained no laptop/computer match, so the hardware was constructed as editable
semantic parts, with a real hinge pivot, keycaps and physical legends, ports,
speaker grilles, webcam, touchpad, rubber feet and edge radii.

Editable source project: `f390580e-a512-4300-afd5-93e66faa7b5e`, committed
revision **5**, named **Kestro buyback — precision service journey**.

Project: https://higgsfield.ai/3d-jutsu/f390580e-a512-4300-afd5-93e66faa7b5e

The hosted exporter emits four per-node animation records. The website GLB
merges their channels and samplers into one `BuybackJourney` animation, rebasing
sampler indices and preserving all original geometry buffers, PBR materials and
animation data. Extra provenance is stored in `asset.extras`.

## Runtime contract

- Standard glTF coordinates: metres, **Y up**, device front toward **+Z**.
- Exactly one animation clip: **`BuybackJourney`**, duration **3 seconds**.
- Six tracks target `DeviceRoot` (position/rotation), `LidHinge` (rotation),
  `CaseRoot` (position/scale) and `CaseLidHinge` (rotation).
- Authored at 30 fps, frames 1/31/61/91 are the canonical 0/1/2/3-second poses.
- Scrub in response to the native stage control. No automatic looping,
  continuous orbit, full rotation, device spinning or separate canvas controls.
- Plain PBR inputs, no external textures or decoder dependencies.
- Remove/dispose the `ENV_`, `CAM_` and `LGT_` roots before fitting the website
  scene; the website supplies its own environment, camera, lights and shadow.
- After those roots are removed: **26 mesh primitives, 32,814 triangles**.
- File size: **1,813,740 bytes**. Defer loading until the stage approaches view.

The case lid carries one 38mm-wide physical Kestro print, copied exactly from
the three owned polygons in `lib/brand-mark.tsx`. It uses brand-blue ink
`#1E40FF` (converted to linear PBR values), with the third facet at 70% ink
coverage over the carton. The flat print sits 0.2mm above the lid to avoid
z-fighting and is parented to `CaseLidHinge`; it has no independent motion,
container, text, barcode or surrounding symbol. This is illustrative branded
packaging, not a claim about an existing Kestro fulfilment service.

The six-row keyboard spans 280.8mm, 86.1% of the 326mm body width. The closed
inner display clears keycaps by approximately 0.2mm; the closed case's lid foam
clears the device's outer lid by approximately 5.5mm. The enclosure has complete
side walls, a fitted foam bed and an independently hinged lid.

## Poses

| Time         | Pose                                                             |
| ------------ | ---------------------------------------------------------------- |
| 0s           | Open laptop on the studio floor, lid at 107 degrees              |
| 1s           | Restrained inspection pose, three-degree pitch/eight-degree turn |
| 1.267–1.567s | Device closes and lifts clear as packaging is introduced         |
| 2s           | Closed device seated inside the open foam-lined case             |
| 3s           | Case closed; device and packaging shift together by only 25mm    |

Payment conditions remain ordinary text outside the scene; there are no money
symbols, coins, receipts, bank badges, floating pictograms or numbered graphics.

## Verification

Rendered and visually inspected blockout, detailed open hardware, final open
hardware, the packed state, the placement midpoint and the closed shipping case
from the delivery camera. Corrected a frame crop, key-row alignment, closed-lid
clearance and a parent-scale-dependent side-wall sizing error before delivery.

The final native GLB was parsed with Three's GLTFLoader, then the merged clip was
sampled with an AnimationMixer at 0, 1, 1.267, 1.5, 2, 2.5 and 3 seconds. All
tracks range from 0 to 3; all poses have finite, plausible bounds. Full scene
dimensions at canonical poses, after environment roots are removed:

| Time | Width   | Height  | Depth   |
| ---- | ------- | ------- | ------- |
| 0s   | 0.3285m | 0.2310m | 0.2770m |
| 1s   | 0.3605m | 0.2540m | 0.3086m |
| 2s   | 0.4020m | 0.3548m | 0.3572m |
| 3s   | 0.4020m | 0.0655m | 0.2980m |

The model passes geometry/animation checks and the inspected rendered poses.
The final printed mark was rendered once in the closed pose and inspected for
correct facing, orientation, contact and scale. The complete six animation
tracks' times and values were compared with revision 4 and remain identical.
The website renderer's lighting, responsiveness, reduced-motion behavior,
interaction synchronization and performance are separate integration checks;
they must be verified in the production build. A higher camera elevation for
the packing phase helps reveal the device and foam inside the enclosing walls.
