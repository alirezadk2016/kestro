# Reference Product Photography

## Retired: sell-to-us step photographs (10–11 December 2026)

The owner's own T480 photographs (`public/thinkpad-t480-6.jpg`, `-4`, `-1`
and `-2`) stood beside the sell page's four steps for a day, first cut out
on a lit navy (`public/buyback-photographs/*-navy.webp`, `*-lit.webp`), then
on a lit turntable with Kestro's mark in the photographed screens
(`*-stage.webp`, made by `scripts/build/buyback-stage/`). On 11 December
2026 the owner called the section "no good" and asked for it to match the
site; it has no picture since, and the files and the script were removed.
Git history keeps them. The source photographs themselves are unchanged and
still used elsewhere.

## Retired: owner-approved sell-to-us process images (29 November – 10 December 2026)

The owner explicitly approved applying four selected AI-generated,
photographic-style process illustrations to `/saelg-til-os` and its English
equivalent. This is a narrow exception for that explanation only; the existing
real-machine-photo rule for product catalogues, articles, repairs and other
interior pages is unchanged. The site must visibly identify the sequence as
AI-generated process imagery with example equipment and packaging.

- Assets: `public/buyback-photographs/equipment.webp`, `assessment.webp`,
  `packing.webp` and `ready.webp`, all 1448 × 1086.
- Created with built-in OpenAI `image_gen.imagegen` edits on 29 November 2026.
- Equipment source: the unchanged existing owner-supplied
  `public/thinkpad-t480-4.jpg`; its generated derivative changes the white
  background and red promotional screen to a restrained navy studio and quiet
  blue wallpaper.
- Assessment source: the unchanged owner-supplied `public/thinkpad-t480-2.jpg`,
  with the equipment image as a studio/lighting reference. The selected rear
  view replaces an excluded keyboard macro.
- Packing is generated from those selected views; ready is an edit closing the
  illustrated mailer. Final material-only edits refine the cardboard texture.
- The four selected WebPs were copied without re-encoding from the approved
  final pack. Their dimensions, lengths and SHA256 hashes match its manifest.
- These are not documentary photographs of a customer, stock, an exact offered
  unit or configuration, a Nordic keyboard, an actual inspection/data-erasure
  operation, agreed value, payment, or completed collection. They do not claim
  a certified handling process or specific packaging supplied by Kestro.
- No new retailer/manufacturer photograph was downloaded and no third-party
  Creative Commons licence is asserted for the generated derivatives. The
  original owner-supplied photographs remain unchanged.
- Exact asset map, hashes, source chain and scope:
  [`buyback-photographs.md`](buyback-photographs.md). Complete generation/base
  prompts, final refinements and excluded-variant reason:
  [`buyback-photographs-prompts.json`](buyback-photographs-prompts.json).

## Archived interactive buyback model

- Asset: `public/models/buyback-studio.glb`, authored for Kestro on 28–29 November 2026.
- Original procedural geometry, PBR materials and animation created in the free
  hosted Blender authoring tool. No third-party mesh, texture or photograph was imported.
- The small printed case mark uses Kestro's existing owned `lib/brand-mark.tsx`
  polygons. It is part of the physical model, not a surrounding interface symbol.
- This is an illustrative laptop and packaging example. It does not depict
  available stock or a specific T480 unit.
- Retained as an archived alternative on 29 November 2026; the active sell-to-us
  sequence now uses the four explicitly approved process images above. The
  source model and original owner-supplied photographs are not deleted.
- Full provenance, source project, dimensions, clip contract and asset hash:
  `docs/buyback-3d-scene.md`.

These photographs identify a model, not an available unit, its condition,
its configuration or a relationship with the manufacturer or photographer.
The model gallery carries a visible source and licence credit.

## ThinkPad T14 Gen 2 Intel

- Asset: `public/models/t14/gen2-intel-reference.webp`
- Photographer: Edvard10
- Source: https://commons.wikimedia.org/wiki/File:ThinkPad_T14.jpg
- Original: https://upload.wikimedia.org/wikipedia/commons/a/ac/ThinkPad_T14.jpg
- Licence: CC0 1.0, https://creativecommons.org/publicdomain/zero/1.0/
- Checked: 2026-10-16. The source identifies the Intel Gen 2 variant.
- Processing: resized to 1600 x 1200, converted to WebP, metadata removed.
  No retouching, recolouring or changes to the product or its screen.

Existing owner-supplied ThinkPad T480 photographs remain unchanged.

### Product category reuse (13 November 2026)

The product category collection reuses the unchanged owner-supplied T480 front
photo. The category collection also reuses the licensed WD19 front
reference documented below, with its author, source and CC BY-SA link available
in the collection's native photo-credit disclosure. These show equipment types,
not available inventory or the condition of a unit. Other category references
use the site's existing labelled vector illustrations and format marks; no new
photographs or generated product images were introduced.

## HP EliteBook 840 G8

- Asset: `public/models/elitebook/840-g8-reference.webp`
- Photographer: Infinatious
- Source: https://commons.wikimedia.org/wiki/File:HP_EliteBook_840_G8.png
- Original: https://upload.wikimedia.org/wikipedia/commons/9/9a/HP_EliteBook_840_G8.png
- Licence: CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/
- The resized WebP derivative is available under the same CC BY-SA 4.0 licence.
- Checked: 2026-11-11. File identifies the exact 840 G8 model; own work.
- Original: 1948 x 1799 PNG, SHA256
  `E295CC1EC37497E9DA15DECD8C8CC541EE98128D5AF2970C5E569F1B57B053B0`.
- Processing: resized to 1280 x 1182 and converted to WebP, alpha preserved.
  No retouching, recolouring, screen replacement or product reconstruction.
- WebP SHA256:
  `6B0F8BB23DF5715C40C7F495BF7A9D4581248AC9BDE7787A0A2848B0FDAA2D5F`.
- The image has a UK keyboard; it is not the seller's individual unit or an
  illustration of the seller's Nordic keyboard, condition or included software.

The laptop recommendations have a shared visible model-photo notice and a
native photo-credit disclosure containing both authors, original file pages,
licences and the processing note. The Dell Latitude 5420 recommendation uses
no substituted photograph: no suitable exact-model licence was verified.

## Original pricing illustrations

- Assets: `public/pricing/optiplex-5060-sff-illustration.svg` and
  `public/pricing/ultrasharp-u2419h-illustration.svg`.
- Created for Kestro on 2026-11-11 as original code-native SVG artwork.
- These are labelled illustrations, not photographs of actual stock, seller
  units or evidence of a specific device's condition, accessories or ports.
- Since 2026-11-17 they no longer appear on `/priser`, which is a text price
  table; they remain on the products hub and the model pages.
- No manufacturer/retailer image or manual drawing was copied, traced,
  embedded or linked as an external image. No logos or operating-system
  screenshots appear in the artwork.
- OptiPlex: the thin SFF chassis uses the published approximate proportions
  292 x 92.6 x 290 mm, distinct from the Micro or mini-tower. The front vent
  pattern and I/O arrangement are an original schematic treatment, not an
  assertion of exact component positions or included optional equipment.
- U2419H: the screen treatment uses a 16:9 panel with a slim black frame and
  silver pedestal; published body width/height are 538.5 x 313.7 mm. The
  stand/base and reflections are original schematic artwork.
- Factual references, checked 2026-11-11:
  - https://www.dell.com/support/manuals/en-in/optiplex-5060-sff/optiplex_5060_sff_setup_and_specs/physical-system-dimensions?guid=guid-9a766954-743d-41f1-b3ce-8828e4297689&lang=en-us
  - https://www.dell.com/support/manuals/en-in/optiplex-5060-sff/optiplex_5060_sff_setup_and_specs/front-view?guid=guid-cd24c6a2-daef-411f-8e94-0c7e9ff8d174&lang=en-us
  - https://dl.dell.com/manuals/all-products/esuprt_display_projector/esuprt_display/dell-u2419h-monitor_user%27s-guide_en-us.pdf

The factual references do not grant a licence to republish Dell's artwork.
The price collection must retain a visible illustration label for these
assets and its separate model-photo/individual-unit distinction.

## Original product illustrations

- Assets: `public/products/*.svg`, five files since 2026-11-12 (the WD19's
  and the ThinkPad Ultra Dock's were replaced by photographs): the desktops,
  monitors and the dock without a licensed photograph or a pricing
  illustration.
- Laptops have none. On 2026-11-11 the owner asked that every laptop shown
  be a real photograph of that model, so the seven laptop drawings (X1
  Carbon, L14, EliteBook 840, ProBook 450, Latitude 5410, Latitude 7490,
  ZBook 15) were deleted. Those models show no picture until a licensed
  exact-model or owner-supplied photograph is added; the Latitude 7490 got
  one on 2026-11-12.
- Generated for Kestro on 2026-11-11 by `scripts/build/product-art.mjs`
  (deterministic; rerun after changing a definition). Code-native artwork in
  the language of the pricing illustrations: pale studio field, soft floor
  shadow, graphite hardware, empty screens, no logos.
- They show a format, not a model's exact appearance: an upright SFF case,
  a one-litre case, a monitor on a height-adjustable column and a USB-C
  dock. Each of those
  comes from lib/models.ts. Colour is not recorded there, so every machine
  is the same neutral graphite.
- No manufacturer or retailer image, drawing or manual was copied, traced or
  referenced for proportions beyond those facts.
- Every frame that shows one carries the label "Illustration", and each alt
  text in `lib/model-media.ts` describes what is drawn.

## Dell Latitude 7490

- File: `public/models/latitude-7490/front-open-reference.webp` (1600 x 1200)
- Source page: https://commons.wikimedia.org/wiki/File:Dell_Latitude_7490_running_Ubuntu_Cinnamon_23.10.jpg
- Author: Ahunt (own work, taken 2024-03-14)
- Licence: CC0 1.0, https://creativecommons.org/publicdomain/zero/1.0/
- Accessed: 2026-11-12, from the Commons 1920 px thumbnail of the 2071 x 1944
  original. Viewed at 8-bit: a photograph of the machine itself (open on a
  wooden table, Dell logo, 8th-generation Intel sticker), not a screenshot,
  although Commons also files it under free screenshots. The screen shows an
  Ubuntu Cinnamon desktop; the alt text says it shows a Linux desktop.
- Changes: cropped to 4:3 and resized to 1600 x 1200; WebP quality 82;
  metadata removed. The whole screen and keyboard are in frame; the lower
  palm rest is cut because the open laptop is taller than a 4:3 frame. No
  retouching, recolouring or other edits.

## Dell Dock WD19

All three files are derivatives and stay under CC BY-SA 4.0. The credit on
the page says "cropped" or "resized".

- File: `public/models/dell-wd19/rear-ports-reference.webp` (1600 x 1200,
  second in the gallery)
  - Source page: https://commons.wikimedia.org/wiki/File:Dell_WD19_(model_K20A)-5814.jpg
  - Author: Raimond Spekking (own work, taken 2025-11-13)
  - Licence: CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/
  - Accessed: 2026-11-12, from the 3840 px Commons thumbnail of the 5768 x
    3245 original. Commons names the model as WD19, type K20A; the rating
    label in the same series (file -5810) reads "WD19 / K20A".
  - Changes: cropped to 4:3 around the rear port row (audio, two
    DisplayPort, HDMI, USB-C, two USB-A, Ethernet, power) and resized to
    1600 x 1200; the cable end of the dock falls outside the frame. WebP
    quality 82, metadata removed. No other edits.
  - Also the picture of the article /vejledninger/vaelg-dockingstation
    (24 December 2026, `lib/guide-photos.ts`), with the same credit.
- File: `public/models/dell-wd19/vent-end-reference.webp` (1600 x 1200)
  - Source page: https://commons.wikimedia.org/wiki/File:Dell_WD19_(model_K20A)-5815.jpg
  - Author: Raimond Spekking (own work, taken 2025-11-13)
  - Licence: CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/
  - Accessed: 2026-11-12, from the 1920 px Commons thumbnail of the 3377 x
    3377 original.
  - Changes: cropped to 4:3 (the far end of the dock falls outside the frame)
    and resized to 1600 x 1200; WebP quality 82, metadata removed. No other
    edits.

- File: `public/models/dell-wd19/front-reference.webp` (1600 x 900, the
  card image and first in the gallery since 2026-11-12: it is the one view
  that shows the whole dock, shown uncropped on the card)
  - Source page: https://commons.wikimedia.org/wiki/File:Dell_WD19_(model_K20A)-5812.jpg
  - Author: Raimond Spekking (own work, taken 2025-11-13)
  - Licence: CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/
  - Accessed: 2026-11-12, from the 1920 px Commons thumbnail of the 5578 x
    3138 original. Front face: power button, USB-C, USB-A, audio jack.
  - Changes: not cropped (the dock spans the frame); resized to 1600 x 900,
    WebP quality 82, metadata removed. The credit on the page says
    "resized". No other edits.

The WD19 illustration (`public/products/dell-wd19.svg`) was deleted with its
entry in `scripts/build/product-art.mjs` and its alt in `lib/model-media.ts`.

## Lenovo ThinkPad Ultra Dock

A trimmed derivative; it stays under CC BY-SA 4.0. The credit on the page says
"trimmed".

- File: `public/models/lenovo-thinkpad-ultra-dock/top-view-reference.webp`
  (1600 x 777)
- Source page: https://commons.wikimedia.org/wiki/File:ThinkPad_Ultra_docking_station.JPG
- Author: Paowee (own work, taken 2023-11-18)
- Licence: CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/
- Accessed: 2026-11-12, from the 3840 px Commons thumbnail of the 4191 x
  2115 original; licence and author re-checked through the Commons API the
  same day. Commons describes it as "A Lenovo ThinkPad Ultra docking
  station". Viewed at 8-bit: the dock alone from above on a white surface,
  docking connector, guides, Lenovo and ThinkPad logos and the side tower
  all in frame. Chosen over "ThinkPad T470 docked in the Ultra docking
  station" (same author and licence), where the laptop covers the dock
  except for its tower.
- Changes: only the empty margins trimmed (the whole device stays in frame,
  natural aspect about 2.06:1, not cropped to 4:3) and resized to 1600 px
  wide; WebP quality 82, metadata removed. No straightening, exposure or
  other edits.
- Second gallery view: `public/models/lenovo-thinkpad-ultra-dock/docked-t470-reference.webp`
  (1600 x 1057), from https://commons.wikimedia.org/wiki/File:ThinkPad_T470_docked_in_the_Ultra_docking_station.JPG,
  Paowee (own work, taken 2023-11-18), CC BY-SA 4.0,
  https://creativecommons.org/licenses/by-sa/4.0/. Accessed 2026-11-12
  from the 1920 px Commons thumbnail of the 3910 x 2582 original; viewed at
  8-bit. It shows how the dock is used, with a T470 (a T480-era machine)
  clicked onto it. Not cropped; resized to 1600 x 1057, WebP quality 82,
  metadata removed, no other edits. The credit on the page says "resized".

The Ultra Dock illustration (`public/products/lenovo-thinkpad-ultra-dock.svg`)
was deleted with its entry (and the now unused drawing function) in
`scripts/build/product-art.mjs` and its alt in `lib/model-media.ts`.

## Models still without a photograph (searched 2026-11-12)

Searched: Wikimedia Commons full-text and title search per model and
generation (the API rate-limited this environment repeatedly, so some
queries ran two or three times), plus Openverse (licences CC0, PDM, BY,
BY-SA), which also indexes Commons and Flickr. Flickr's image server
(live.staticflickr.com) is blocked by this build environment's network
policy, so a photo hosted only on Flickr cannot be downloaded here; those
are listed as candidates. Nothing was substituted, and no drawing, render or
generated image was added.

Laptops and the workstation (each keeps its empty dark well):

- ThinkPad X1 Carbon (page: Gen 6-8). Candidate: "Lenovo X1 carbon 6th
  generation" by pedrik, CC BY 2.0,
  https://www.flickr.com/photos/24388834@N04/39826813730 (licence, author
  and 6th-generation title confirmed on the Flickr page; 4151 x 3916
  original). Tried again on 2026-11-12: Openverse's record
  (be28099e-3133-4452-9aa5-e4e9b7efb3d8) and its image proxy hold only the
  1024 x 966 size, below the 1200 px minimum, and every size on
  live.staticflickr.com (and the farm/c1 static hosts) is refused by this
  environment's proxy. Not used; it needs the 1600 px or larger file
  downloaded from somewhere Flickr is reachable. The four IAEA
  Imagebank "ThinkPad X1 Carbon gen7 (0)-(3)" files (CC BY 2.0) were
  viewed and rejected: each screen shows a video call with identifiable
  people, and one has a person's hand in frame. Other Commons X1 Carbon
  files are Gen 1, 2 or 5.
  Update 2026-11-21: an exact Gen 8 front view is now used, with its
  author's primary reuse declaration independently checked; see below.
- ThinkPad L14: nothing on Commons or Openverse.
- EliteBook 840 (page: G5 and G6): Commons has G1, G3, G4 and G8 only.
- ProBook 450 (page: G7 and G8): nothing; Commons has a ProBook 640 G1.
- Latitude 5410: nothing; the LaptopMedia video on Commons is still
  "License review needed".
  Update 2026-11-21: the original LaptopMedia video now independently
  confirms its Creative Commons reuse declaration; a front view is used
  as documented below. This supersedes the earlier unresolved status.
- Latitude 5420 (`lib/external-laptops.ts`): nothing on Commons or
  Openverse.
- ZBook 15 (page: G5 and G6): Commons and Openverse have G3, ZBook 14/17
  and an older "ZBook Mobile 15" press photo only.

Desktops, monitors and docks (each keeps its labelled illustration):

- EliteDesk 800 (page: G4 and G5 SFF): Commons has the 800 G2 mini and 705
  G1 only.
- ThinkCentre M720q Tiny: Commons has the M715q and M75q-1, other models.
- OptiPlex 5060 (SFF and Micro): one exact file, "Dell OptiPlex 5060
  Micro" by Jackpen7, CC BY-SA 4.0,
  https://commons.wikimedia.org/wiki/File:Dell_OptiPlex_5060_Micro.jpg.
  Viewed and not used: an upright Micro mounted behind a monitor, so a 4:3
  frame cuts the machine in half and the background is a desk, cables
  and the monitor. Kept the pricing illustration.
- UltraSharp U2419H, EliteDisplay E243, ThinkVision T24i: nothing; Commons
  and Openverse have other UltraSharp and ThinkVision models.
- ThinkPad Ultra Dock: photographed since 2026-11-12 (above), shown whole
  at its natural aspect now that the card frames wide photos uncropped.
- HP USB-C Dock G5: nothing; "USB-C dock front/back" on Commons is a
  third-party dock.

## Exact-model video stills (21 November 2026)

Six complete-device photographs were selected from LaptopMedia videos. The
three front views are catalogue/detail references. The three underside views
are supplemental gallery photographs only: `modelMedia()` deliberately does
not return them as card or hero images. Every view is of the named generation
and platform; none is assigned to another generation or sibling model.

### Permission and processing

- Author and required attribution: **LaptopMedia**.
- Licence: **CC BY 3.0**, https://creativecommons.org/licenses/by/3.0/.
- Primary verification, 2026-11-21: each original YouTube watch page below,
  requested with `app=desktop&hl=en`, identifies LaptopMedia as the publisher
  and includes a visible metadata row headed `License`, with the value
  `Creative Commons Attribution license (reuse allowed)`. The corresponding
  Wikimedia Commons file records identify the same author, YouTube source
  and CC BY 3.0 licence. Commons still carries its pending independent video
  review marker; the author's original licence declaration was therefore
  checked directly rather than treating that marker as verification.
- Acquisition: 1920 px JPEG video thumbnails from Wikimedia Commons'
  `videoinfo`/TimedMediaHandler thumbnail service. The selected frames are
  listed below. JPEG files are copied unchanged into `public/models/`.
  A still frame is an extraction from the licensed video; the visible credit
  explicitly says `video frame`. No retouching, background removal, product
  reconstruction, screen replacement, recolouring, rotation or local cropping.
- Visual inspection: all six whole devices and all their corners remain in
  frame. The front views have white backgrounds; original Cyrillic keyboard
  legends remain visible and are identified in the localized alt text. They
  are reference units, not proof of Nordic keyboard layout, condition,
  configuration, availability or ownership by Kestro.
- Attribution is supplied through `ModelMedia.credit` and each supplemental
  image's `credit`: author, primary source link, licence and licence link.
  The existing gallery displays these credits for the selected image.

### Front views used by the catalogue

**ThinkPad T14 Gen 1 AMD** — `public/models/t14/gen1-amd-front-reference.jpg`,
1920 x 1440, frame at 18 seconds.

- Primary: https://www.youtube.com/watch?v=eHQjbtcbt1g
- Commons: https://commons.wikimedia.org/wiki/File:Lenovo_ThinkPad_T14_*360_degrees*.webm
- Scope: only the existing T14 family page covering Gen 1 and Gen 2. The
  original Gen 2 Intel photograph remains in that page's gallery. This Gen 1
  photograph is not used on the Gen 3, Gen 4 or Gen 5 individual pages.

**ThinkPad X1 Carbon Gen 8** — `public/models/x1-carbon/gen8-front-reference.jpg`,
1920 x 1440, the Commons default poster frame.

- Primary: https://www.youtube.com/watch?v=Dkzl9vMPP9w
- Commons: https://commons.wikimedia.org/wiki/File:Lenovo_ThinkPad_X1_Carbon_8th_Gen_*360_degrees*.webm
- Scope: only the existing X1 Carbon family page covering Gen 6–8, explicitly
  labelled Gen 8. Never assigned to the separate Gen 9–12 pages.

**Dell Latitude 5410** — `public/models/latitude-5410/front-reference.jpg`,
1920 x 1440, frame at 1 second.

- Primary: https://www.youtube.com/watch?v=GfeEm279CrE
- Commons: https://commons.wikimedia.org/wiki/File:Dell_Latitude_14_5410_*360_degrees*.webm
- Scope: Latitude 5410 only; not the externally recommended Latitude 5420.

### Supplemental underside references

Each is 1920 x 1080, from the frame at 8 seconds, showing the intact computer
with its bottom cover installed. These photographs show real service-cover
layout, not disassembled internals or the appearance of a front display.

**ThinkPad T14 Gen 5 Intel** —
`public/models/t14-gen-5/intel-underside-reference.jpg`.

- Primary: https://www.youtube.com/watch?v=Y5eSTzvPOOU
- Commons: https://commons.wikimedia.org/wiki/File:How_to_open_Lenovo_ThinkPad_T14_Gen_5_(Intel)_-_disassembly_and_upgrade_options.webm

**ThinkPad L16 Gen 1 Intel** —
`public/models/l16-gen-1/intel-underside-reference.jpg`.

- Primary: https://www.youtube.com/watch?v=Ls4b4ZSFty0
- Commons: https://commons.wikimedia.org/wiki/File:How_to_open_Lenovo_ThinkPad_L16_Gen_1_(Intel)_-_disassembly_and_upgrade_options.webm

**ThinkPad E16 Gen 2 Intel** —
`public/models/e16-gen-2/intel-underside-reference.jpg`.

- Primary: https://www.youtube.com/watch?v=DY_-5NBw5PM
- Commons: https://commons.wikimedia.org/wiki/File:How_to_open_Lenovo_ThinkPad_E16_Gen_2_(Intel)_-_disassembly_and_upgrade_options.webm

### Remaining coverage

The original three photographed laptop families are now joined by X1 Carbon
and Latitude 5410, for **five laptop families with catalogue front photos**.
Three additional model pages have accurate underside references but no
front-view hero. The other Lenovo generations, L14 family, EliteBook 840
G5/G6, ProBook 450 G7/G8 and ZBook 15 G5/G6 still need an exact-model
owner-supplied or explicitly licensed photograph. Manufacturer PSREF and
review-site product photographs were not copied merely because they were
publicly visible. The existing 840 G8 photo was not substituted for G5/G6,
nor was a T14s Gen 6 Snapdragon video used for Gen 5 Intel. No synthetic
laptop illustration or generated hardware photo was added.

## Catalogue primary photos expanded on 21 November 2026

26 additional models now have genuine, complete-device reference photographs.
Each source was checked on the original creator's YouTube watch page for the
explicit Creative Commons reuse declaration and independently in the video
metadata. Model identity was checked against the original title, description,
linked review and visible hardware. These are model references, not photographs
of available Kestro stock. Family pages use an identified generation within
their documented scope.

All 26 sources were published before 1 August 2025 and retain CC BY 3.0;
[the Commons YouTube license template](https://commons.wikimedia.org/wiki/Template:YouTube_CC-BY)
documents that the later change to CC BY 4.0 was not retroactive. The
[YouTube license guide](https://support.google.com/youtube/answer/2797468?hl=en)
explains attribution and reuse. Source title, creator, source link and license
are retained in the registry and customer-facing photo credits. Decorative
leading emoji are omitted from source-title typography. The six existing
CC-video photo records also retain their verified original source titles.

Processing is limited to selection of one complete video frame, proportional
resizing to 1600px and WebP encoding at quality 90. There is no crop, device
reconstruction, retouch, recolouring, screen replacement or background
replacement. Original watermarks remain. Most sources have white backgrounds;
Nano Gen 2 retains the creator's blue studio, and P16 Gen 1/L14 Gen 3 retain
the original review desk and screen charts. Public credit identifies them as
video frames. Detailed original metadata, license HTML and inspected contact
sheets are preserved in the task output directory.

| Model                            | Local photo                                     | Original work and source                                                                                                   | Creator                | Upload date | Frame | License                                                   |
| -------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------- | ----------- | ----- | --------------------------------------------------------- |
| HP ProBook 450                   | `/models/hp-probook-450/front-reference.webp`   | [HP ProBook 450 G8 in 360 degrees](https://www.youtube.com/watch?v=d-OHaYt4-B0)                                            | LaptopMedia            | 20210203    | 3s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad E14 Gen 4        | `/models/e14-gen-4/front-reference.webp`        | [Lenovo ThinkPad E14 Gen 4 - Ports info and 360º look](https://www.youtube.com/watch?v=LK64hTOeqwk)                        | LaptopMedia Benchmarks | 20230630    | 1s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad E14 Gen 5        | `/models/e14-gen-5/front-reference.webp`        | [Lenovo ThinkPad E14 Gen 5 - Ports info and 360º look](https://www.youtube.com/watch?v=eRoxz7xcUes)                        | LaptopMedia Benchmarks | 20240127    | 1s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad E16 Gen 1        | `/models/e16-gen-1/front-reference.webp`        | [Lenovo ThinkPad E16 Gen 1 - Ports info and 360º look](https://www.youtube.com/watch?v=Ki15Xyl0Nn8)                        | LaptopMedia Benchmarks | 20240127    | 1s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad L13 Gen 3        | `/models/l13-gen-3/front-reference.webp`        | [Lenovo ThinkPad L13 Gen 3 - Ports info and 360º look](https://www.youtube.com/watch?v=HWGQJEnJlYs)                        | LaptopMedia Benchmarks | 20230630    | 1s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad L14              | `/models/l14/front-reference.webp`              | [Lenovo ThinkPad L14 - Ports info and 360º look](https://www.youtube.com/watch?v=509_UZNjcQY)                              | LaptopMedia Benchmarks | 20220510    | 1s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad L14 Gen 3        | `/models/l14-gen-3/front-reference.webp`        | [[REVIEW] Lenovo ThinkPad L14 Gen 3](https://www.youtube.com/watch?v=Yw4o8baJxUQ)                                          | LaptopMedia            | 20220924    | 260s  | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad L14 Gen 4        | `/models/l14-gen-4/front-reference.webp`        | [Lenovo ThinkPad L14 Gen 4 (Intel) - Ports info and 360º look](https://www.youtube.com/watch?v=rAPw1kMu6HU)                | LaptopMedia Benchmarks | 20240201    | 1s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad P1 Gen 5         | `/models/p1-gen-5/front-reference.webp`         | [Lenovo ThinkPad P1 Gen 5 - Ports info and 360º look](https://www.youtube.com/watch?v=9g09RPp6iFk)                         | LaptopMedia Benchmarks | 20230630    | 1s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad P1 Gen 6         | `/models/p1-gen-6/front-reference.webp`         | [Lenovo ThinkPad P1 Gen 6 - Ports info and 360º look](https://www.youtube.com/watch?v=ecbUtUMMhDw)                         | LaptopMedia Benchmarks | 20240127    | 1s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad P14s Gen 3       | `/models/p14s-gen-3/front-reference.webp`       | [Lenovo ThinkPad P14s Gen 3 - Ports info and 360º look](https://www.youtube.com/watch?v=aPZar2PC6Hg)                       | LaptopMedia Benchmarks | 20230630    | 1s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad P16 Gen 1        | `/models/p16-gen-1/front-reference.webp`        | [[REVIEW] Lenovo ThinkPad P16 Gen 1 - A titan of a workstation](https://www.youtube.com/watch?v=aDeNm9WDacM)               | LaptopMedia            | 20230430    | 355s  | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad P16s Gen 1       | `/models/p16s-gen-1/front-reference.webp`       | [Lenovo ThinkPad P16s Gen 1 - Ports info and 360º look](https://www.youtube.com/watch?v=0MIS8ODNW8M)                       | LaptopMedia Benchmarks | 20230505    | 1s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad T14 Gen 3        | `/models/t14-gen-3/front-reference.webp`        | [[REVIEW] Lenovo ThinkPad T14 Gen 3 - business laptop with great screen](https://www.youtube.com/watch?v=lSpxuYyQceQ)      | LaptopMedia            | 20221214    | 101s  | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad T14 Gen 4        | `/models/t14-gen-4/front-reference.webp`        | [Lenovo ThinkPad T14 Gen 4 - Ports info and 360º look](https://www.youtube.com/watch?v=XMOWZMoQEfs)                        | LaptopMedia Benchmarks | 20240127    | 2s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad T14s Gen 3       | `/models/t14s-gen-3/front-reference.webp`       | [Lenovo ThinkPad T14s Gen 3 - Ports info and 360º look](https://www.youtube.com/watch?v=-rl3bf5QJvE)                       | LaptopMedia Benchmarks | 20230505    | 2s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad T16 Gen 1        | `/models/t16-gen-1/front-reference.webp`        | [Lenovo ThinkPad T16 Gen 1 - Ports info and 360º look](https://www.youtube.com/watch?v=GvF6TA6qsHg)                        | LaptopMedia Benchmarks | 20221003    | 2s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad X1 Carbon Gen 10 | `/models/x1-carbon-gen-10/front-reference.webp` | [Lenovo ThinkPad X1 Carbon 10th Gen - Ports info and 360º look](https://www.youtube.com/watch?v=t2in9Y4E8BA)               | LaptopMedia Benchmarks | 20221007    | 2s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad X1 Carbon Gen 9  | `/models/x1-carbon-gen-9/front-reference.webp`  | [Lenovo ThinkPad X1 Carbon 9th Gen - Ports info and 360º look](https://www.youtube.com/watch?v=Sl5NtJ3A-FQ)                | LaptopMedia Benchmarks | 20220516    | 2s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad X1 Nano Gen 1    | `/models/x1-nano-gen-1/front-reference.webp`    | [Lenovo ThinkPad X1 Nano in 360 degrees](https://www.youtube.com/watch?v=vPsKKM16nJo)                                      | LaptopMedia Benchmarks | 20210421    | 2s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad X1 Nano Gen 2    | `/models/x1-nano-gen-2/front-reference.webp`    | [Lenovo Thinkpad X1 Nano Gen 2 - Ultrabook siêu mỏng, hiệu năng vượt trội!!!](https://www.youtube.com/watch?v=HUMC1Y23kmg) | An Phát Computer       | 20221202    | 25s   | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad X1 Yoga Gen 6    | `/models/x1-yoga-gen-6/front-reference.webp`    | [Lenovo ThinkPad X1 Yoga Gen 6 - Ports info and 360º look](https://www.youtube.com/watch?v=FfrVZnJ3sWQ)                    | LaptopMedia Benchmarks | 20221003    | 2s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad X1 Yoga Gen 7    | `/models/x1-yoga-gen-7/front-reference.webp`    | [Lenovo ThinkPad X1 Yoga Gen 7 - Ports info and 360º look](https://www.youtube.com/watch?v=7W1NZzgSTvM)                    | LaptopMedia Benchmarks | 20221003    | 2s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad X1 Yoga Gen 8    | `/models/x1-yoga-gen-8/front-reference.webp`    | [Lenovo ThinkPad X1 Yoga Gen 8 - Ports info and 360º look](https://www.youtube.com/watch?v=wY3SHxlSEcY)                    | LaptopMedia Benchmarks | 20240127    | 2s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad X13 Gen 3        | `/models/x13-gen-3/front-reference.webp`        | [Lenovo ThinkPad X13 Gen 3 - Ports info and 360º look](https://www.youtube.com/watch?v=pNzmAm9Vq5Q)                        | LaptopMedia Benchmarks | 20230630    | 2s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Lenovo ThinkPad X13 Gen 4        | `/models/x13-gen-4/front-reference.webp`        | [Lenovo ThinkPad X13 Gen 4 - Ports info and 360º look](https://www.youtube.com/watch?v=6z4zlrwduFs)                        | LaptopMedia Benchmarks | 20240130    | 2s    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |

Coverage after this change: **33 of 68 models** have a real primary photo,
up from 7. **35 still need an exact-model photo with suitable composition and
commercial reuse permission.** A licensed underside, cropped chassis, another
generation, retailer slideshow or a monitor obscuring a mini PC does not count
as a suitable primary product photo. The manufacturer's public CDN or PSREF
URL alone was not treated as a grant to republish. HP, Lenovo and Dell asset
workflows may provide authorized partner imagery, but no blanket permission
for Kestro was established.

Remaining primary-photo gaps:

- HP EliteBook 840
- HP ZBook 15
- HP EliteDesk 800
- Lenovo ThinkCentre M720q Tiny
- Dell OptiPlex 5060
- Dell UltraSharp U2419H
- HP EliteDisplay E243
- Lenovo ThinkVision T24i
- HP USB-C Dock G5
- Lenovo ThinkPad T14 Gen 5
- Lenovo ThinkPad T14s Gen 2
- Lenovo ThinkPad T14s Gen 4
- Lenovo ThinkPad T14s Gen 5
- Lenovo ThinkPad T16 Gen 2
- Lenovo ThinkPad T16 Gen 3
- Lenovo ThinkPad X1 Carbon Gen 11
- Lenovo ThinkPad X1 Carbon Gen 12
- Lenovo ThinkPad X1 2-in-1 Gen 9
- Lenovo ThinkPad X1 Nano Gen 3
- Lenovo ThinkPad X13 Gen 2
- Lenovo ThinkPad X13 Gen 5
- Lenovo ThinkPad X13 Yoga Gen 2
- Lenovo ThinkPad X13 Yoga Gen 3
- Lenovo ThinkPad X13 Yoga Gen 4
- Lenovo ThinkPad L14 Gen 5
- Lenovo ThinkPad L13 Gen 4
- Lenovo ThinkPad L16 Gen 1
- Lenovo ThinkPad E14 Gen 6
- Lenovo ThinkPad E16 Gen 2
- Lenovo ThinkPad P14s Gen 4
- Lenovo ThinkPad P14s Gen 5
- Lenovo ThinkPad P16s Gen 2
- Lenovo ThinkPad P16s Gen 3
- Lenovo ThinkPad P1 Gen 7
- Lenovo ThinkPad P16 Gen 2

## Knowledge articles and practical guides (27 November 2026)

The owner's rule is that a laptop on this site is shown in a real photograph,
never a generated or rendered one. The knowledge pages carried AI-generated
plates (`public/viden/*.webp`, `public/images/practical/*.webp`) and three
Cycles renders; all of them left those pages, and the twelve files only they
used were deleted. Their prompts remain in `assets/artwork/manifest.json` and
in git history.

Six articles now show a photograph that was already on the site, unchanged:

| Article                        | Photograph                                                      | Source and licence             |
| ------------------------------ | --------------------------------------------------------------- | ------------------------------ |
| `windows-10-support-slutter`   | `/thinkpad-t480-6.jpg`                                          | Owner-supplied                 |
| `refurbished-eller-ny-baerbar` | `/thinkpad-t480-4.jpg`                                          | Owner-supplied                 |
| `tjek-brugt-baerbar-foer-koeb` | `/thinkpad-t480-7.jpg`                                          | Owner-supplied                 |
| `refurbished-eller-brugt`      | `/thinkpad-t480-3.jpg`                                          | Owner-supplied                 |
| `thinkpad-elitebook-latitude`  | `/models/t14/gen2-intel-reference.webp`                         | Edvard10, CC0 (above)          |
| `standardiser-firmacomputere`  | `/models/lenovo-thinkpad-ultra-dock/docked-t470-reference.webp` | Paowee, CC BY-SA 4.0 (resized) |

The article hero names each one under the picture; a licensed file carries
its author linked to the Commons page and its licence linked with
`rel="license"`, and the Article schema states `creditText`, `license` and
`acquireLicensePage`. The other eight articles and all eight practical guides
have no picture: no real photograph of their subject (RAM, a drive, a battery,
the inside of a laptop) has been licensed, and a generic laptop standing in
for one would be decoration. `lib/guide-photos.ts` is the list.

## The rest of the site (28 November 2026)

The same rule reached the interior pages. The front page keeps its hero
scene and its four category cards: the owner asked for the front page's
pictures to stay as they are. What replaced what elsewhere:

| Page                          | Was                                               | Now                                                                                                                                                                |
| ----------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| /saelg-til-os                 | AI workbench (`graphics/buyback.webp`)            | `/thinkpad-t480-6-navy.webp`, owner-supplied; since 10 December 2026 the four T480 step photographs above                                                          |
| /flaadeloesninger hero        | AI room of laptops (`cards/fleet-scene.webp`)     | ThinkPad T470 in an Ultra Dock, Paowee, CC BY-SA 4.0, credited in the caption; replaced 2 December 2026 by the generated fleet room, the owner's choice, see below |
| /flaadeloesninger 3D fallback | the same AI room                                  | `/thinkpad-t480-6-navy.webp`; the 3D rollout and its poster left the page on 2 December 2026                                                                       |
| /kvalitet                     | three AI pictures of a lid with more wear on each | none: the grades are described in words                                                                                                                            |
| /reparation                   | four-step AI sequence of a RAM swap               | none                                                                                                                                                               |

Deleted with them: `public/graphics/*`, `public/images/repairs/*`, and the
unused `VidenPlate`, `Statement` and `RepairPhotoSequence` components. The
front page still uses the hero scene and the category cards in `public/hero/`
and `public/cards/`; `fleet-scene.webp` is linked from no public page.

### /flaadeloesninger header (2 December 2026)

The owner called the header amateur, so the Paowee T470 photograph left the
page (it stays on the Ultra Dock model page and its guide, credited there).
A stage with the owner's own T480 photograph cut out three times in a line
followed the same day; the owner called it ugly and chose a generated
picture over a real photograph for this page. The header now shows
`public/cards/fleet-scene.webp`, the generated fleet room that stood there
before 28 November, full height on the right from lg and fading into the
navy, and at the top on a phone. Its alt describes what it shows, a row of
identical laptops on a workbench, and nothing on the page presents it as a
photograph of Kestro's premises. The cut-out stage file was deleted.

### Archived sell-to-us conceptual still-lifes

An earlier four-step explanation used three original, generated
conceptual still-lifes: `/buyback-journey/offer.webp`, `collection.webp` and
`agreement.webp`. They show stationery, an empty packing box and a document
folio. They were labelled as process illustrations and depict no machine,
actual transaction, certification or payment receipt. The hardware picture
was the owner's genuine T480 photograph. These files remain archived design
alternatives and are not the active sell-to-us imagery after the owner's
29 November 2026 selection above. Full historical prompts and provenance:
[`buyback-journey-artwork.md`](buyback-journey-artwork.md).

## Fonts: Vazirmatn for Persian (18 December 2026)

The staff section of the panel and the time clock read in Persian in
Vazirmatn by Saber Rastikerdar and the Vazirmatn Project Authors, version
33.0.3 from the `vazirmatn` package, its Farsi Digits cut, which draws the
digits 0 to 9 as Persian ones. Licence: SIL Open Font License 1.1, which
allows embedding and redistribution with the licence beside the files; the
licence is in `lib/fonts/vazirmatn-fd/OFL.txt`. Five weights (400 to 800)
are served from the site itself through `next/font/local`
(`lib/fonts/persian.ts`) and downloaded only by a page in Persian.

## Makers' marks: Lenovo, HP and Dell (24 December 2026)

The front page's category section shows the marks of the three brands the
site carries models of (`components/BrandMarks.tsx`), at the owner's
request for a logo where the band under the hero read as empty.

- Paths: Simple Icons 16.41.0 (npm `simple-icons`, the compilation released
  under CC0 1.0), `icons/lenovo.svg`, `hp.svg` and `dell.svg`, copied
  verbatim. Their recorded sources: Lenovo's press kits
  (news.lenovo.com/press-kits), HP Brand Central
  (brandcentral.hp.com, the HP logo page) and dell.com, with Dell
  Technologies' logo guidelines.
- The marks are trademarks of Lenovo, HP Inc. and Dell Inc. The CC0
  covers the drawing, not the trademark. They are used only to name the
  makers of the machines Kestro resells, in one colour, under the label
  "Maskiner fra" / "Machines from", never as a partner, customer or
  endorsement; the footer's line says Kestro is not affiliated with them.
- Lenovo's viewBox is cropped to its mark (`0 7.997 24 8.006`, measured
  with getBBox); the paths are not altered.
