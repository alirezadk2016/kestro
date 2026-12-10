import type { Localized } from "./i18n";
import type { Model } from "./models";
import { pricingMedia } from "./pricing-media";
import catalogueReferencePhotos from "./model-reference-photos.json";

/*
 * The one picture each model shows on a card and at the top of its page.
 *
 * A photograph where there is a licensed or owner-supplied one, otherwise a
 * studio illustration from scripts/build/product-art.mjs (or the two the
 * pricing collection already drew). Every frame says which it is, and each
 * alt describes what is drawn — the format and the documented features — not
 * the model's exact appearance, which a drawing does not claim.
 *
 * Laptops are the exception: they show a real photograph of that model or
 * nothing. The owner asked on 11 November 2026 that no laptop be shown with
 * an artificial picture, so a laptop without a licensed or owner-supplied
 * photograph has no entry below and its card and page open without one.
 */
export type ModelMedia = {
  src: string;
  width: number;
  height: number;
  kind: "photo" | "illustration";
  alt: Localized;
  /** Catalogue-only clipping of the frame's thin blank source edge. */
  sourceFrame?: boolean;
  credit?: NonNullable<Model["images"]>[number]["credit"];
};

/* Intrinsic sizes of the photographs, so the frame never shifts. */
const PHOTO_SIZE: Record<string, { width: number; height: number }> = {
  "/thinkpad-t480-6.jpg": { width: 1179, height: 1115 },
  "/thinkpad-t480-4.jpg": { width: 1179, height: 1142 },
  "/models/t14/gen2-intel-reference.webp": { width: 1600, height: 1200 },
  "/models/latitude-7490/front-open-reference.webp": { width: 1600, height: 1200 },
  "/models/dell-wd19/front-reference.webp": { width: 1600, height: 900 },
  "/models/lenovo-thinkpad-ultra-dock/top-view-reference.webp": { width: 1600, height: 777 },
};

/*
 * Exact-model reference photographs, selected as complete, unretouched frames
 * from the creators' CC-licensed videos. The primary YouTube license declaration
 * was checked for every source; the original three below also have matching
 * Commons CC BY 3.0 records. The JSON registry holds later exact-model photos.
 * docs/media-licenses.md records each source, license and selected frame.
 * A generation-family page may show a labelled generation within its scope.
 * Never reuse these photos for a newer generation's individual model page.
 */
const REFERENCE_PHOTOS: Record<string, ModelMedia> = {
  ...(catalogueReferencePhotos as Record<string, ModelMedia>),
  "lenovo-thinkpad-t14": {
    src: "/models/t14/gen1-amd-front-reference.jpg",
    sourceFrame: true,
    width: 1920,
    height: 1440,
    kind: "photo",
    alt: {
      da: "Referencefoto: ThinkPad T14 Gen 1 AMD, åben forfra med sort skærm og kyrilliske tastaturtegn",
      en: "Reference photo: ThinkPad T14 Gen 1 AMD, open front view with a black screen and Cyrillic keyboard legends",
    },
    credit: {
      author: "LaptopMedia",
      source: "https://www.youtube.com/watch?v=eHQjbtcbt1g",
      title: "Lenovo ThinkPad T14 *360 degrees*",
      licence: "CC BY 3.0 (video frame)",
      licenceUrl: "https://creativecommons.org/licenses/by/3.0/",
    },
  },
  "lenovo-thinkpad-x1-carbon": {
    src: "/models/x1-carbon/gen8-front-reference.jpg",
    sourceFrame: true,
    width: 1920,
    height: 1440,
    kind: "photo",
    alt: {
      da: "Referencefoto: ThinkPad X1 Carbon Gen 8, åben forfra med sort skærm og kyrilliske tastaturtegn",
      en: "Reference photo: ThinkPad X1 Carbon Gen 8, open front view with a black screen and Cyrillic keyboard legends",
    },
    credit: {
      author: "LaptopMedia",
      source: "https://www.youtube.com/watch?v=Dkzl9vMPP9w",
      title: "Lenovo ThinkPad X1 Carbon 8th Gen *360 degrees*",
      licence: "CC BY 3.0 (video frame)",
      licenceUrl: "https://creativecommons.org/licenses/by/3.0/",
    },
  },
  "dell-latitude-5410": {
    src: "/models/latitude-5410/front-reference.jpg",
    sourceFrame: true,
    width: 1920,
    height: 1440,
    kind: "photo",
    alt: {
      da: "Referencefoto: Dell Latitude 5410, åben skråt forfra på hvid baggrund med kyrilliske tastaturtegn",
      en: "Reference photo: Dell Latitude 5410, open three-quarter front view on white with Cyrillic keyboard legends",
    },
    credit: {
      author: "LaptopMedia",
      source: "https://www.youtube.com/watch?v=GfeEm279CrE",
      title: "Dell Latitude 14 5410 *360 degrees*",
      licence: "CC BY 3.0 (video frame)",
      licenceUrl: "https://creativecommons.org/licenses/by/3.0/",
    },
  },
};

/* Underside views are supplemental references, never card or hero substitutes. */
const ADDITIONAL_PHOTOS: Record<string, NonNullable<Model["images"]>> = {
  "lenovo-thinkpad-t14-gen-5": [
    {
      src: "/models/t14-gen-5/intel-underside-reference.jpg",
      photographic: true,
      alt: {
        da: "Referencefoto: hele undersiden af en ThinkPad T14 Gen 5 Intel med bunddækslet monteret",
        en: "Reference photo: complete underside of a ThinkPad T14 Gen 5 Intel with its bottom cover attached",
      },
      credit: {
        author: "LaptopMedia",
        source: "https://www.youtube.com/watch?v=Y5eSTzvPOOU",
        title: "How to open Lenovo ThinkPad T14 Gen 5 (Intel) - disassembly and upgrade options",
        licence: "CC BY 3.0 (video frame)",
        licenceUrl: "https://creativecommons.org/licenses/by/3.0/",
      },
    },
  ],
  "lenovo-thinkpad-l16-gen-1": [
    {
      src: "/models/l16-gen-1/intel-underside-reference.jpg",
      photographic: true,
      alt: {
        da: "Referencefoto: hele undersiden af en ThinkPad L16 Gen 1 Intel med bunddækslet monteret",
        en: "Reference photo: complete underside of a ThinkPad L16 Gen 1 Intel with its bottom cover attached",
      },
      credit: {
        author: "LaptopMedia",
        source: "https://www.youtube.com/watch?v=Ls4b4ZSFty0",
        title: "How to open Lenovo ThinkPad L16 Gen 1 (Intel) - disassembly and upgrade options",
        licence: "CC BY 3.0 (video frame)",
        licenceUrl: "https://creativecommons.org/licenses/by/3.0/",
      },
    },
  ],
  "lenovo-thinkpad-e16-gen-2": [
    {
      src: "/models/e16-gen-2/intel-underside-reference.jpg",
      photographic: true,
      alt: {
        da: "Referencefoto: hele undersiden af en ThinkPad E16 Gen 2 Intel med bunddækslet monteret",
        en: "Reference photo: complete underside of a ThinkPad E16 Gen 2 Intel with its bottom cover attached",
      },
      credit: {
        author: "LaptopMedia",
        source: "https://www.youtube.com/watch?v=DY_-5NBw5PM",
        title: "How to open Lenovo ThinkPad E16 Gen 2 (Intel) - disassembly and upgrade options",
        licence: "CC BY 3.0 (video frame)",
        licenceUrl: "https://creativecommons.org/licenses/by/3.0/",
      },
    },
  ],
};

export function additionalModelPhotos(model: Model): NonNullable<Model["images"]> {
  return ADDITIONAL_PHOTOS[model.slug] ?? [];
}

const monitor24: Localized = {
  da: "Illustration: 24-tommer skærm på højdejusterbar fod",
  en: "Illustration: a 24-inch monitor on a height-adjustable stand",
};
const usbcDock: Localized = {
  da: "Illustration: USB-C-dock med værtskabel",
  en: "Illustration: a USB-C dock with its host cable",
};

const ILLUSTRATION_ALT: Record<string, Localized> = {
  "hp-elitedesk-800": {
    da: "Illustration: stationær pc i et stående SFF-kabinet",
    en: "Illustration: a desktop PC in an upright SFF case",
  },
  "lenovo-thinkcentre-m720q": {
    da: "Illustration: mini-pc i et 1-liters kabinet",
    en: "Illustration: a mini PC in a one-litre case",
  },
  "hp-elitedisplay-e243": monitor24,
  "lenovo-thinkvision-t24i": monitor24,
  "hp-usb-c-dock-g5": usbcDock,
};

/*
 * The photographs shot on a scene rather than on a white studio ground
 * (10 December 2026): a desk, a table, an office, a coloured wall. Every
 * other catalogue photograph stands on white (its edge reads 249–255 of
 * 255), so on a white stage the machine stands free and the photograph
 * has no visible edge. These six would show their room as a hard-edged
 * box, so they keep a frame of their own: a print with a corner.
 */
const SCENE_PHOTOS = new Set([
  "/models/l14-gen-3/front-reference.webp",
  "/models/p16-gen-1/front-reference.webp",
  "/models/x1-nano-gen-2/front-reference.webp",
  "/models/t14/gen2-intel-reference.webp",
  "/models/latitude-7490/front-open-reference.webp",
  "/models/lenovo-thinkpad-ultra-dock/top-view-reference.webp",
]);

/* On pure white, with the machine within 8% of a side: shown unfaded. */
const FLUSH_PHOTOS = new Set([
  "/thinkpad-t480-6.jpg",
  "/thinkpad-t480-4.jpg",
  "/models/dell-wd19/front-reference.webp",
]);

/**
 * "scene" for a photograph with its room in it, "studio" for one on white,
 * "flush" for one on pure white whose machine comes close to its sides.
 */
export function photoGround(src: string): "studio" | "scene" | "flush" {
  return SCENE_PHOTOS.has(src) ? "scene" : FLUSH_PHOTOS.has(src) ? "flush" : "studio";
}

export function modelMedia(model: Model): ModelMedia | null {
  const reference = REFERENCE_PHOTOS[model.slug];
  if (reference) return reference;
  const photo = model.images?.[0];
  if (photo && PHOTO_SIZE[photo.src]) {
    return {
      src: photo.src,
      ...PHOTO_SIZE[photo.src],
      kind: "photo",
      alt: photo.alt,
      credit: photo.credit,
    };
  }
  const priced = pricingMedia[model.slug];
  if (priced && priced.kind === "illustration") {
    return {
      src: priced.src,
      width: priced.width,
      height: priced.height,
      kind: "illustration",
      alt: priced.alt,
    };
  }
  const alt = ILLUSTRATION_ALT[model.slug];
  if (!alt) return null;
  return {
    src: `/products/${model.slug}.svg`,
    width: 1200,
    height: 900,
    kind: "illustration",
    alt,
  };
}
