import { ImageResponse } from "next/og";
import { brandTile } from "@/lib/brand-mark";

/*
 * The favicon, at three sizes.
 *
 * It was 32×32 only. That is right for a tab strip and too small for search:
 * Google shows a site's icon beside its results only when the file is a
 * multiple of 48 px square, so with nothing else on offer every result showed
 * the generic globe. 48 is the smallest it takes, 192 is what Android and a
 * home-screen shortcut ask for, and 32 stays for the tab. /favicon.ico, which
 * crawlers and older browsers ask for without reading the page, is rewritten
 * to the 48 in next.config.mjs.
 *
 * The mark, flat white on the brand blue (lib/brand-mark.tsx). At these sizes
 * a gradient would be invisible; a silhouette is what reads. The installed
 * app's 512px and maskable icons and the iPhone's home-screen icon are drawn
 * from the same tile: app/icon-512.png, app/icon-maskable.png and
 * app/apple-icon.tsx.
 */
const SIZES = [32, 48, 192] as const;

export function generateImageMetadata() {
  return SIZES.map((px) => ({
    id: String(px),
    size: { width: px, height: px },
    contentType: "image/png",
  }));
}

export default function Icon({ id }: { id: string }) {
  const px = Number(id) || 32;
  /* The proportions of the 32 px drawing, which was tuned by eye: a 20×18
     mark and a 7 px corner on a 32 px tile. */
  const k = px / 32;
  return new ImageResponse(
    brandTile({
      mark: { width: Math.round(20 * k), height: Math.round(18 * k) },
      radius: Math.round(7 * k),
    }),
    { width: px, height: px },
  );
}
