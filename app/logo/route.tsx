import { ImageResponse } from "next/og";
import { brandTile } from "@/lib/brand-mark";

/*
 * The logo, at a size a search engine will accept.
 *
 * The Organization block claims this URL as the company's logo, and Google
 * states a minimum of 112px for that image. The only raster mark the site had
 * was /icon at 32×32 — right for a tab strip, too small to be a logo — and
 * /opengraph-image, which is a 1200×630 social card and is not a logo at all.
 * Passing either would be claiming something the file is not.
 *
 * So this is a third rendering of the same three paths, at 512×512 on the
 * brand blue, from the one tile in lib/brand-mark.tsx that the favicon and the
 * app icons are drawn from too.
 *
 * A route rather than a file in public/ for the same reason: one definition of
 * the geometry, three sizes generated from it.
 */
export const runtime = "nodejs";

const SIZE = 512;

export function GET() {
  return new ImageResponse(brandTile({ mark: { width: 300, height: 263 } }), {
    width: SIZE,
    height: SIZE,
    headers: {
      /* Immutable in practice: the geometry only changes when the brand
         does, and then the whole site changes with it. */
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}
