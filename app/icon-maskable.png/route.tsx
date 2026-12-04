import { ImageResponse } from "next/og";
import { brandTile } from "@/lib/brand-mark";

/*
 * The installed app's icon for phones that cut their own shape (28 November
 * 2026).
 *
 * Android masks a home-screen icon to a circle, a squircle or a rounded square
 * depending on the phone, and it cuts from a full square. So this one has no
 * corners of its own and no transparent edge, and the mark sits well inside
 * the safe zone — the central circle, 80% of the width, that every mask keeps.
 * A 256×225 box has a half-diagonal of 170px against the zone's 205, so even
 * the mark's corners clear the tightest circle with room to spare.
 *
 * Built once at build time; see app/icon-512.png for the rest.
 */
export const dynamic = "force-static";

const SIZE = 512;

export function GET() {
  return new ImageResponse(brandTile({ mark: { width: 256, height: 225 } }), {
    width: SIZE,
    height: SIZE,
    headers: { "cache-control": "public, max-age=86400, stale-while-revalidate=604800" },
  });
}
