import sharp from "sharp";

import { TEAM_PHOTO } from "@/lib/team-input";

/*
 * A photograph from the panel, made safe to serve (7 December 2026).
 *
 * Nothing the browser sent is kept. The bytes must start the way a JPEG, a
 * PNG or a WebP starts — the file name and the type the browser claims are
 * not asked — and are then decoded and drawn again as a new WebP: upright by
 * its own orientation, squared, 640px, on the site's light grey where it was
 * transparent, sRGB, with no EXIF (no camera, no place, no time). An SVG, an
 * HTML page renamed .jpg or a polyglot never gets past the first check, and
 * anything that does is re-encoded, not stored.
 */

export type PhotoKind = "jpeg" | "png" | "webp";

export function sniffImage(bytes: Uint8Array): PhotoKind | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return "jpeg";
  if (
    bytes.length > 8 &&
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, index) => bytes[index] === byte)
  )
    return "png";
  if (bytes.length > 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return null;
}

export type PortraitResult =
  { ok: true; data: Buffer } | { ok: false; error: "type" | "small" | "unreadable" };

/* Paper-dim, the light sections' ground: a cut-out portrait sits on it
   rather than on black, which is what a transparent pixel becomes in JPEG. */
const BACKGROUND = "#F3F4F6";

export async function portraitFrom(bytes: Buffer): Promise<PortraitResult> {
  if (!sniffImage(bytes)) return { ok: false, error: "type" };
  try {
    const options = { limitInputPixels: 50_000_000, failOn: "error" as const, animated: false };
    const meta = await sharp(bytes, options).metadata();
    if (!meta.width || !meta.height) return { ok: false, error: "unreadable" };
    if (Math.min(meta.width, meta.height) < TEAM_PHOTO.minSide)
      return { ok: false, error: "small" };
    /* Rotation by the EXIF orientation happens before the resize whatever
       the call order; the crop is anchored at the top, because a portrait
       cut from the centre loses the forehead. The panel's cropper sends a
       square already, which this leaves as it is. */
    const data = await sharp(bytes, options)
      .rotate()
      .flatten({ background: BACKGROUND })
      .resize(TEAM_PHOTO.size, TEAM_PHOTO.size, { fit: "cover", position: "top" })
      .webp({ quality: 82, effort: 5 })
      .toBuffer();
    return { ok: true, data };
  } catch {
    return { ok: false, error: "unreadable" };
  }
}
