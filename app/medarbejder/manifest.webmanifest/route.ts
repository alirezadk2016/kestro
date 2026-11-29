/*
 * The time clock as its own app (28 November 2026).
 *
 * The site's manifest opens on the front page, and the clock linked it like
 * every other page — so an employee who chose "Install" or "Add to Home
 * Screen" on the clock got the public website on their home screen, not the
 * clock. This one starts on /medarbejder and stays there.
 */
export const dynamic = "force-static";

export function GET() {
  return new Response(
    JSON.stringify({
      id: "/medarbejder",
      name: "Kestro stempelur",
      short_name: "Stempelur",
      description: "Stempl ind og ud, se dine timer og bed om fravær.",
      lang: "da",
      dir: "ltr",
      start_url: "/medarbejder",
      scope: "/medarbejder",
      display: "standalone",
      theme_color: "#080D1B",
      background_color: "#0B1426",
      icons: [
        { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
        { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    }),
    {
      headers: {
        "content-type": "application/manifest+json",
        "cache-control": "public, max-age=0, must-revalidate",
        "x-robots-tag": "noindex",
      },
    },
  );
}
