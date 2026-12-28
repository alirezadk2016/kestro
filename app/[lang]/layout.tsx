import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { notFound } from "next/navigation";
import "../globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import PageViewTracker from "@/components/PageViewTracker";
import Analytics from "@/components/Analytics";
import AppServiceWorker from "@/components/AppServiceWorker";
import { installCaptureScript } from "@/components/InstallApp";
/* Aliased: the project already has a component called Analytics, and it is
   the Google one. Two different collectors with one name in one file is a
   mistake waiting to be made. */
import { Analytics as VercelAnalytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import ConsentBanner, { consentAskScript } from "@/components/ConsentBanner";
import { CraftMarkDefs } from "@/components/CraftMark";
import LanguageHint, { languageHintScript } from "@/components/LanguageHint";
import { company } from "@/lib/company";
import { langs, htmlLang, isLang, metaFor, type Lang } from "@/lib/i18n";
import { SITE_ORIGIN } from "@/lib/site";

/*
 * One family for the whole site. The wordmark is set in it too, so a heading
 * next to the logo is the same letterforms rather than a near-miss.
 *
 * adjustFontFallback is off on purpose, and the fallback face is written by
 * hand in globals.css instead. Next's own version is `src: local("Arial")`,
 * and Chromium resolves local() by exact family name rather than through
 * fontconfig aliases — so on Android and most Linux, where nothing is
 * literally called Arial, that face never loads. Text then renders in
 * system-ui with none of the metric overrides, and when Plus Jakarta Sans
 * finally swaps in, every line box changes height at once.
 *
 * Measured on a 390px viewport at Slow 4G and 4x CPU: CLS 0.259 on every page
 * for a browser whose language is not Scandinavian, which is where the
 * language bar at the top of the document turns a 16px height change into a
 * shift of the whole page. Google's "poor" band starts at 0.25. With a
 * fallback face that resolves, the same measurement is 0.000.
 */
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
  adjustFontFallback: false,
});

export function generateStaticParams() {
  return langs.map((lang) => ({ lang }));
}

/*
 * Only "da" and "en" are languages, and the router is told so.
 *
 * Route segment config applies to the whole subtree, so this one line also
 * refuses an unknown slug under /produkter, /ydelser and /vejledninger. That
 * is deliberate, and it is what makes a wrong URL render at all.
 *
 * Next answers an unmatched param by serving the prerendered /_not-found
 * document — app/not-found.tsx, complete in the first byte. The alternative is
 * to accept the param, reach a page, and let that page call notFound(); in
 * Next 15.5.25 and 15.5.26 that path never emits the boundary as HTML.
 * Measured on a three-file app built from nothing but a root layout, a
 * not-found file and a page whose whole body is notFound():
 *
 *   <div hidden><!--$?--><template id="B:0"></template></div>
 *   <div hidden id="S:0"></div>
 *
 * An opened Suspense boundary and an empty completion for it. The marker text
 * is in the streaming payload and nowhere in the document, so the page is
 * correct once React boots and blank until then. Reproduced outside this
 * repository, so it is the framework's behaviour and not ours to fix here —
 * but it is ours to route around, and refusing the param one layer earlier
 * does exactly that.
 *
 * It also fixes the 500 that the accept-everything version caused: a request
 * for /index.html reached this segment with lang="index.html", and although
 * this layout calls notFound() for it, the page beside it renders in parallel,
 * reaches copy[lang] first and throws. Google reads a 5xx as "the host is
 * unwell" and slows the crawl of the whole site.
 *
 * The isLang guard below stays as the second line of defence.
 */
export const dynamicParams = false;

const meta = {
  da: {
    title: "Brugte og refurbished computere til virksomheder | Kestro",
    description:
      "Refurbished bærbare, stationære og skærme til virksomheder i Danmark og Norge – dansk eller norsk tastatur, stand og pris på skrift, før I bestiller.",
  },
  en: {
    title: "Refurbished business computers for companies | Kestro",
    description:
      "Refurbished laptops, desktops and screens for firms in Denmark and Norway. Danish or Norwegian keyboard, and condition and price in writing first.",
  },
} satisfies Record<Lang, { title: string; description: string }>;

/*
 * The Search Console and Bing ownership tags, if there are any.
 *
 * Without a verified property nobody can see a single search impression: the
 * site can rank and be clicked and the only record of it is in Google's, not
 * ours. Verification is one meta tag, but the token is issued per property and
 * is not something that can be written here in advance — so it is read from
 * the environment and the tag simply does not render until it is set.
 *
 * That means verifying is a variable in Vercel and a redeploy, with no code
 * change and no commit. DNS verification stays the better option where the
 * domain's records are reachable; this is the fallback that always works.
 *
 * Not a secret: the token is a public claim of ownership, visible in the page
 * source of every verified site on the web. It is an environment variable
 * because it differs per deployment, not because it needs hiding.
 *
 * Bing's is written here as the fallback (18 December 2026): the owner added
 * www.kestro.dk to Bing Webmaster Tools by hand after its Search Console
 * import failed, and Bing issued this token for that account. It is also in
 * public/BingSiteAuth.xml, Bing's file method, so either check passes. A
 * different account means a different token: change both.
 */
const BING_SITE_VERIFICATION = "740525080E90A12DCE425DA5D3082841";
const verification = {
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : {}),
  other: {
    "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION || BING_SITE_VERIFICATION,
  },
};

/*
 * The colour of the browser's own bar, and of the installed app's title bar:
 * the top of the header (globals.css .glass-nav), so either one runs into the
 * page without a seam. The same value as theme_color in app/manifest.webmanifest/route.ts.
 */
export const viewport: Viewport = {
  themeColor: "#080D1B",
};

export async function generateMetadata(props: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const params = await props.params;
  const lang: Lang = isLang(params.lang) ? params.lang : "da";

  return {
    title: meta[lang].title,
    description: meta[lang].description,
    ...(Object.keys(verification).length > 0 ? { verification } : {}),
    /* For "Add to Home Screen" on an iPhone: the name under the icon, and a
       black status bar over the navy header rather than a white one. The
       icon itself is app/apple-icon.tsx; the rest is app/manifest.webmanifest/route.ts. */
    appleWebApp: { capable: true, title: "Kestro", statusBarStyle: "black" },
    /* The site's app (app/manifest.webmanifest/route.ts); the time clock
       names its own in app/medarbejder/layout.tsx. */
    manifest: "/manifest.webmanifest",
    ...metaFor("/", lang),
  };
}

export default async function RootLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  /* A promise since Next 15: the segment is not read until it is awaited, so a
     layout can start rendering before the request has been parsed. */
  params: Promise<{ lang: string }>;
}>) {
  const { lang: segment } = await params;

  if (!isLang(segment)) notFound();
  const lang: Lang = segment;

  /*
   * Organization until there is a street address, LocalBusiness once there is.
   *
   * LocalBusiness is the type Google reads for the map pack, and for a company
   * that sources and prepares machines in one city that listing is worth more
   * than most links pointing at the site. But the type is a claim: it says
   * this is a business a customer can come to, and asserting it while
   * company.street is empty would be claiming a place that the markup cannot
   * name. So the type follows the data rather than leading it — fill in
   * street and postcode in lib/company.ts and the schema upgrades itself,
   * along with the PostalAddress, telephone, taxID and DK-prefixed vatID that
   * are already wired to those fields.
   */
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": company.street ? "LocalBusiness" : "Organization",
    "@id": `${SITE_ORIGIN}/#organization`,
    name: company.name,
    url: SITE_ORIGIN,
    description: meta[lang].description,
    /* The mark at 512×512, from app/logo/route.tsx. Google reads `logo` for
       the knowledge panel and states a 112px minimum, so neither the 32px
       favicon nor the 1200×630 social card could stand in for it — one is too
       small and the other is not a logo. Written as an ImageObject with its
       dimensions so the size does not have to be fetched to be known. */
    logo: {
      "@type": "ImageObject",
      url: `${SITE_ORIGIN}/logo`,
      width: 512,
      height: 512,
      caption: company.name,
    },
    /* The same file again as the organisation's general image. Distinct
       property, same asset: `logo` is the mark, `image` is what may be shown
       beside the entity. */
    image: `${SITE_ORIGIN}/logo`,
    email: company.email,
    ...(company.phoneDisplay ? { telephone: company.phoneDisplay } : {}),
    /* Street and CVR are added to the schema the moment they exist in
       lib/company.ts, so the structured data never claims an address the site
       does not show. */
    address: {
      "@type": "PostalAddress",
      ...(company.street ? { streetAddress: company.street } : {}),
      ...(company.postcode ? { postalCode: company.postcode } : {}),
      addressLocality: company.city,
      addressCountry: "DK",
    },
    ...(company.cvr ? { vatID: `DK${company.cvr.replace(/\D/g, "")}`, taxID: company.cvr } : {}),
    areaServed: ["DK", "NO"],
    /* The profiles that are this same organisation elsewhere. sameAs is how a
       search engine resolves separate pages to one entity instead of
       guessing: the accounts the footer links from, then the listings. */
    sameAs: [...company.social, ...company.listings].map((profile) => profile.href),
    contactPoint: {
      "@type": "ContactPoint",
      ...(company.phoneDisplay ? { telephone: company.phoneDisplay } : {}),
      email: company.email,
      contactType: "sales",
      areaServed: ["DK", "NO"],
      availableLanguage: ["da", "en"],
    },
  };

  /*
   * The site as an entity, alongside the company that runs it.
   *
   * Organization says who Kestro is; this says what kestro.dk is and which
   * language you are looking at, which is what lets Google tie the Danish and
   * English trees together as one site rather than two. No SearchAction: the
   * site has no search page, and declaring one that does not exist is the kind
   * of structured data that earns a manual action rather than a sitelink.
   */
  const webSiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_ORIGIN}/#website`,
    name: company.name,
    url: lang === "da" ? SITE_ORIGIN : `${SITE_ORIGIN}/en`,
    description: meta[lang].description,
    inLanguage: lang === "da" ? "da-DK" : "en",
    publisher: { "@id": `${SITE_ORIGIN}/#organization` },
  };

  return (
    /* Dark by declaration (round 41, 28 December 2026): the browser drew
       its own scrollbar and native controls for a white page, so on Windows
       a bright bar ran down the navy. The light sections and the white cards
       ask for light again in globals.css. The panel and the clock have their
       own html and keep their own schemes. */
    <html lang={htmlLang[lang]} className="scheme-dark">
      <body className={`${jakarta.variable} bg-brand-950 font-sans text-paper antialiased`}>
        {/* The gradients every mark fills from, once per document. */}
        <CraftMarkDefs />
        <script
          type="application/ld+json"
          // Escape the angle bracket so a value can never close the script
          // tag early. Everything here is our own data today, but the escape
          // costs nothing and stops that from becoming a rule to remember.
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationJsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(webSiteJsonLd).replace(/</g, "\\u003c"),
          }}
        />
        {/* Before anything is painted: shows the consent banner on a first
            visit, so it is drawn with the page instead of after hydration. */}
        <script dangerouslySetInnerHTML={{ __html: consentAskScript }} />
        {/* Catches the browser's "this site can be installed" before React
            is ready to hear it, for the footer's install button. */}
        <script dangerouslySetInnerHTML={{ __html: installCaptureScript }} />
        {/* First in the document, though it is drawn at the foot of the
            screen: at the end of a long page it arrived with the last bytes
            and was the page's slowest paint. A consent question before the
            content is also where a screen reader should meet it. */}
        <ConsentBanner lang={lang} />
        {lang === "da" && (
          <>
            {/* Before the bar below is parsed, so the first paint is already
                right and nothing shifts once React boots. */}
            <script dangerouslySetInnerHTML={{ __html: languageHintScript }} />
            <LanguageHint />
          </>
        )}
        <Header lang={lang} />
        <main id="indhold" tabIndex={-1} className="focus:outline-none">
          {children}
        </main>
        <Footer lang={lang} />
        {/* Our own count, so the numbers also exist in our own panel and
            survive a change of host or plan. Sends a path, nothing else. */}
        <PageViewTracker />
        <Analytics />
        <AppServiceWorker />
        {/*
         * Vercel's own two, beside Google's.
         *
         * The dashboard read zero visitors for the life of the site, and it
         * was right to: switching Web Analytics on in Vercel only opens the
         * endpoint. Nothing reports to it until the page ships the client that
         * pings it, and the project had never installed one. Zero meant
         * "nothing was ever sent", not "nobody came".
         *
         * These are deliberately not behind the consent banner, and Google's
         * tag deliberately still is. The difference is what each one does:
         * gtag sets identifiers and belongs to an advertising business, so it
         * is asked for. Vercel's collector sets no cookie, writes nothing to
         * the browser, and builds no cross-site profile — it counts a page
         * view and derives a country. That is the same footing as the server
         * log every host already keeps.
         *
         * It also fixes the hole that made the numbers useless: the tag only
         * ever counted visitors who pressed "Accepter statistik". Everyone who
         * declined or ignored the banner was invisible, and there is no way to
         * know how large that group is from inside it. This one counts
         * everybody, which is what makes a trend worth reading.
         *
         * Speed Insights is the one that matters for search: every Core Web
         * Vital measured so far has been a lab number from a throttled
         * headless browser here. This is field data from real devices, which
         * is the kind Google actually ranks on.
         *
         * Both are declared in the privacy policy. If this should sit behind
         * the banner after all, it is one condition here and nothing else.
         *
         * Only on Vercel, and that is not a detail. Both clients load from
         * /_vercel/…, which Vercel's edge serves and Next does not — so
         * everywhere else the browser gets a 404, refuses the HTML as a
         * script, and logs two errors on every page. The verify suite checks
         * the console on every route and caught exactly that. Teaching the
         * check to ignore it would have blunted a guard that has already
         * caught a real bug in this project; mounting them only where they
         * resolve costs nothing and leaves the console clean everywhere.
         */}
        {process.env.VERCEL && (
          <>
            <VercelAnalytics />
            <SpeedInsights />
          </>
        )}
      </body>
    </html>
  );
}
