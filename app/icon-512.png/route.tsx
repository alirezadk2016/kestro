import { ImageResponse } from "next/og";
import { brandTile } from "@/lib/brand-mark";

/*
 * The installed app's large icon, for app/manifest.webmanifest/route.ts (28 November 2026).
 *
 * A browser asks a manifest for a 192 and a 512 before it offers to install a
 * site; the 192 is the favicon's (app/icon.tsx), and this is the 512 in the
 * same drawing — the favicon's proportions scaled up, rounded corners and all,
 * because this is the one shown as it is: in a desktop launcher, an install
 * dialog, a task bar. A phone that cuts its own shape uses the maskable one
 * beside this instead.
 *
 * Built once at build time. The path ends in .png so it reads as the file it
 * is, and middleware passes it through like any other image.
 */
export const dynamic = "force-static";

const SIZE = 512;
const k = SIZE / 32;

export function GET() {
  return new ImageResponse(
    brandTile({
      mark: { width: Math.round(20 * k), height: Math.round(18 * k) },
      radius: Math.round(7 * k),
    }),
    {
      width: SIZE,
      height: SIZE,
      headers: { "cache-control": "public, max-age=86400, stale-while-revalidate=604800" },
    },
  );
}
