import { ImageResponse } from "next/og";
import { brandTile } from "@/lib/brand-mark";

/*
 * The iPhone's and iPad's home-screen icon (28 November 2026).
 *
 * Safari does not read the icons in the web app manifest for "Add to Home
 * Screen"; it reads <link rel="apple-touch-icon">, which Next writes from this
 * file. 180px is the size an iPhone asks for. A full square with no
 * transparency, because iOS rounds the corners itself and fills a transparent
 * edge with black. The mark at the logo's proportion of its tile.
 *
 * Middleware lets /apple-icon through without a language prefix, for the
 * reason /icon and /logo are let through.
 */
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(brandTile({ mark: { width: 105, height: 92 } }), size);
}
