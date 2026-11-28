import type { MetadataRoute } from "next";

/*
 * The site as an installable app (28 November 2026).
 *
 * The owner asked for kestro.dk as an app. This is the first half of the
 * answer: a web app manifest, which is what lets Chrome, Edge and Samsung
 * Internet offer "Install" and Safari's "Add to Home Screen" open the site in
 * its own window, with its own icon, instead of a browser tab. The second half
 * is public/sw.js, which gives the installed app something to show without a
 * connection. Nothing here is a second site: the app is these same pages.
 *
 * Next serves this at /manifest.webmanifest and links it from every page.
 *
 * Danish, because the app opens on the Danish front page and Danish is the
 * site's default; an English reader is one tap from /en, as in a tab.
 *
 * The colours are the page's own: theme_color is the top of the header bar
 * (globals.css .glass-nav), so the window's title bar runs into it without a
 * seam, and background_color is the body, which is what the splash screen
 * shows while the first page loads.
 *
 * The shortcuts are what a long press on the icon offers. Three pages that
 * exist and that someone opening the app is likely to be after; no more,
 * because a menu of everything is a menu of nothing.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Kestro",
    short_name: "Kestro",
    description: "Refurbished bærbare, stationære og skærme til virksomheder i Danmark og Norge.",
    lang: "da",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    theme_color: "#080D1B",
    background_color: "#0B1426",
    categories: ["business", "shopping"],
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Produkter", url: "/produkter" },
      { name: "Få et tilbud", url: "/tilbud" },
      { name: "Kontakt", url: "/kontakt" },
    ],
  };
}
