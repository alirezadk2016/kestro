import Link from "next/link";
import Container from "./Container";
import Button from "./Button";
import TeamAvatar from "./TeamAvatar";
import type { TeamMember } from "@/lib/company";
import FeatureStrip from "./FeatureStrip";
import { ui } from "@/lib/nav";
import { localePath, type Lang } from "@/lib/i18n";

/*
 * No "use client" here on purpose. The hero is a photograph, six lines of text
 * and two links — it renders on the server and ships no JavaScript of its own.
 * No entrance (round 23, 23 December 2026): the headline, the buttons and
 * the status line fading up one after another was the template hero; the
 * page now arrives whole.
 */

const copy = {
  da: {
    /* Two lines, two weights of attention: what it is, then who it is for.
       The second line carries the brand colour, so the headline has a
       hierarchy inside itself rather than being one even block.

       "Refurbished" is in the headline because it is the word the page is
       about and the word a buyer types; "Erhvervscomputere." alone said
       what but not which kind, and the h1 is the one line every reader and
       every crawler takes. */
    headlineTop: ["Refurbished", "erhvervscomputere."],
    /* What the buyer gets, not where (24 December 2026, the owner chose it
       from a demo): "Klar til Norden." named a region, which the sentence
       under it already says (Danmark og Norge). The machines arrive set up,
       tested and with the right keyboard: ready for the day they are used. */
    headlineAccent: "Klar til første arbejdsdag.",
    /* One sentence over the same two lines the slogan used, and it answers
       the question the page is for: what Kestro is, for whom, and in what
       state the machines arrive. "Leverandør", not "indkøbspartner": the
       buyer's contract is with Kestro, and the first sentence on the site is
       where that has to be unambiguous. */
    /* "Brugt" is the machine's history and "refurbished" the work done to it
       afterwards — the distinction the site's own guide draws. The headline
       says refurbished, so the sentence under it says what that means here,
       instead of using the two words as if they were one. */
    subLead: "Kestro skaffer brugte erhvervscomputere til virksomheder",
    /* "i" is tied to "Danmark": as flowing text the line broke after the
       preposition and left it hanging at the end of the first line. */
    sub: "i\u00a0Danmark og Norge og gør dem klar – testede og med nordisk tastatur.",
    /* The project's status on the first screen, once, in small type. A buyer
       who learns it three screens down, after reading "supplier" and "get a
       quote", has reason to feel misled. */
    status:
      "Under etablering – endnu ikke en registreret virksomhed. Vi tager imod forespørgsler, ikke ordrer.",
    statusLink: "Status og vilkår",
    /* No list of steps here. Three numbered lines stood between the sentence
       and the buttons from md up (a phone never showed them), which made five
       blocks of text on the first screen: headline, sentence, steps, actions,
       status. How buying works is the process section and the written-quote
       section further down; the status line under the buttons already says
       an enquiry is not an order. */
    secondary: "Se produkterne",
    qty: "Hvor mange maskiner?",
    talkTo: "Tal med",
  },
  en: {
    headlineTop: ["Refurbished", "business computers."],
    headlineAccent: "Ready for day one.",
    subLead: "Kestro sources used business computers for companies",
    sub: "in\u00a0Denmark and Norway and gets them ready — tested, with a Nordic keyboard.",
    status: "Pre-launch — not yet a registered business. We take enquiries, not orders.",
    statusLink: "Status and terms",
    secondary: "See the products",
    qty: "How many machines?",
    talkTo: "Talk to",
  },
} satisfies Record<Lang, Record<string, string | string[]>>;

/* The full stop at the end of a headline line, tucked back against its word.
   Plus Jakarta Sans gives "." a wide left bearing, and at 36px with the
   headline's negative tracking the dot stood 7px off the "e" while every
   other pair sat 1px apart: on a phone it read "erhvervscomputere ." and
   "Norden .", which looks like a typing error in the one line everybody
   reads. The text is unchanged; only the dot's box moves. */
function tuckStop(text: string) {
  if (!text.endsWith(".")) return text;
  return (
    <>
      {text.slice(0, -1)}
      <span className="-ml-[0.1em]">.</span>
    </>
  );
}

/* "erhvervs-IT" as one unbreakable unit. A browser may break a line after a
   hyphen, and Safari did exactly that on an iPhone; a nowrap span keeps the
   word in the text as written, which a non-breaking hyphen character would
   not. */
function keepTerm(text: string) {
  const term = "erhvervs-IT";
  const i = text.indexOf(term);
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <span className="whitespace-nowrap">{term}</span>
      {text.slice(i + term.length)}
    </>
  );
}

/* The quote form's own bands (components/ContactForm.tsx), so a tap here
   arrives with the band already chosen. */
const QUANTITIES = ["1", "2\u20139", "10\u201349", "50+"] as const;

export default function Hero({ lang, contact }: { lang: Lang; contact?: TeamMember }) {
  const c = copy[lang];

  return (
    /*
     * Sized to the photograph from md up.
     *
     * The scene fills the section with background-size: cover, and cover
     * crops whichever axis is proportionally longer. A section whose height
     * came from its copy was 2.06:1 against a 2.70:1 plate, so cover scaled to
     * the height and cropped the architectural setting. Giving the section the plate's own ratio
     * means nothing is cropped and the composition arrives as it was framed.
     *
     * w-full is not decorative: without it the ratio drives the width as well
     * as the height, and at 1440 the section measured 1456px inside a 1440px
     * viewport.
     *
     * From 1460px the photograph's ratio is a minimum height, not a fixed
     * aspect-ratio. Longer copy, wrapping translations and larger text must
     * be able to grow the section; otherwise overflow-hidden clips the
     * feature strip and the next section appears to cover its labels.
     *
     * The negative top margin is the header's own height, so the photograph
     * runs up behind it the way the reference does — the nav is 82% glass, and
     * a dark ceiling reading faintly through it is the difference between a
     * picture that starts under a bar and a room the bar is standing in. The
     * matching padding puts the copy back below it. 81px is what the header
     * measures at every width from 768 up; verify's overflow pass is what
     * catches it if that ever stops being true.
     *
     * overflow-clip, not -hidden (23 December 2026): the same cut edge, but
     * no scroll container, so the hero's button can drive the bar's button
     * by its own view timeline (globals.css, header-cta-home).
     */
    <section className="home-hero under-bar grain relative flex w-full flex-col overflow-clip bg-brand-950 max-md:-mt-[65px] md:-mt-[81px] md:pt-[81px] min-[1460px]:min-h-[calc(100vw*800/1942)]">
      {/*
       * The scene.
       *
       * The room the product stands in: the glazing, the blue-hour waterfront,
       * the machine on dark stone. It
       * carries what three separate decorations used to be asked to carry —
       * the K watermark, the world map, the cut-out laptop — so all three are
       * gone. One picture, one story.
       *
       * The artwork contains no text or branding. Real headings, actions and
       * the Kestro logo remain in HTML. scripts/build-artwork.mjs exports the
       * desktop plate and a separate mobile crop from the same master.
       */}
      {/*
        Told to the browser before the stylesheet is parsed.

        The scene is a CSS background, which is the right call — it is
        decoration with no alt text to argue about, and it has to behave like
        cover/center, which an <img> does not do for free. The cost is that the
        preload scanner cannot see it: it is the largest element on the page,
        and the browser only learns the URL exists once two stylesheets have
        downloaded and parsed. Measured on the live site: 910ms of resource
        load delay against 240ms of actual download.

        This link is in the markup from the first byte, so the fetch starts
        with the CSS rather than after it. media, because the layer it belongs
        to is hidden below md — a phone should not spend its first connection
        on 85kB it will never draw.
      */}
      <link
        rel="preload"
        as="image"
        href="/hero/scene.avif"
        type="image/avif"
        media="(min-width: 768px)"
        fetchPriority="high"
      />
      {/* A separate portrait plate keeps the product below the mobile copy.
          Browsers without AVIF take the WebP from image-set(). */}
      <link
        rel="preload"
        as="image"
        href="/hero/scene-mobile-portrait.avif"
        type="image/avif"
        media="(max-width: 767px)"
        fetchPriority="high"
      />

      <div
        aria-hidden="true"
        className="hero-scene pointer-events-none absolute inset-0 hidden bg-cover bg-center bg-no-repeat md:block"
      />

      {/*
       * The scrim, over the photograph and under the words.
       *
       * Not a taste decision. Verify measures the headline against whatever
       * the picture is doing behind it, and a photograph has no obligation to
       * be dark where a sentence lands. The left third of this plate is
       * already near-black, so this only has to hold that and let go early —
       * by 66% the window and the machine are untouched.
       */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden md:block"
        style={{
          background:
            "linear-gradient(90deg, rgba(4,7,17,0.82) 0%, rgba(4,7,17,0.90) 11%, rgba(4,7,17,0.88) 34%, rgba(4,7,17,0.60) 45%, rgba(4,7,17,0.20) 55%, rgba(4,7,17,0) 66%)",
        }}
      />

      {/*
       * No words in the room. There were two English stanzas ("People /
       * Technology / A cleaner tomorrow", "IT today / A brighter tomorrow")
       * and a "Scroll" cue set into the photograph as HTML, and a book on
       * the desk with "Circular IT / Stronger businesses" on its spine. On a
       * Danish page they were the first text a crawler met after the
       * navigation and they said nothing a buyer could use, so the stanzas
       * are gone and the book's spine was cleaned out of the plate.
       */}

      {/* Mobile copy sits directly on the portrait's quiet architectural
          upper half. From md the wrapper dissolves into the original layout. */}
      <div className="home-hero-frame relative flex flex-col md:contents">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 md:hidden">
          <div className="hero-scene-mobile absolute inset-0" />
          {/* Enough shade under the glass bar for the logo, no more. */}
          <div
            className="absolute inset-x-0 top-0 h-28"
            style={{
              background: "linear-gradient(180deg, rgba(4,8,18,0.5) 0%, rgba(4,8,18,0) 100%)",
            }}
          />
        </div>

        <div /* Centred, but not in the middle. The reference sets the block
                  high in the frame — 87px of air above the eyebrow against 259
                  below the buttons — because the machine and the waterfront
                  need the lower half. A heavier bottom padding does that
                  without pinning the block to a pixel offset, and it is held
                  back until 2xl: below that the frame has no spare height to
                  give, and asking for it only makes the box taller than the
                  photograph's own ratio, which is paid for in cropped sides.
                  From 2xl 56px over the title and 64 under the last line
                  (23 December 2026): 40 and 96 put the headline 47px under
                  the bar on a 1920 screen, pressed to the ceiling. The two
                  add up to what they did, so the section keeps the
                  photograph's ratio and the machine's front edge keeps its
                  30px over the strip. */
          className="home-hero-copy-wrap relative z-raised flex items-center pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-24 md:flex-1 md:pb-14 md:pt-14 lg:pb-10 lg:pt-8 2xl:pb-12 2xl:pt-12"
        >
          <Container className="home-hero-copy-container">
            <div className="home-hero-copy max-w-2xl lg:max-w-[54%]">
              <div>
                {/* Sized for the longest word it has to hold rather than for
                  the English: "Erhvervscomputere." is one 18-character word
                  that cannot break, and at too large a cap it runs straight
                  out of this column and into the machine beside it. */}
                <h1 className="hero-title font-display font-extrabold leading-[1.02] tracking-display">
                  {/* w-fit, not just block. A block span fills the column, and
                    the contrast check samples the whole box it is given — so
                    the blue line was being measured against the lit stone 150px
                    past its last glyph and failing at 1.57:1, while the ground
                    the letters actually sit on is the near-black wall. Shrink
                    the box to the words and the reading is the real one. */}
                  {/* The trailing spaces are for everything that reads the text
                    rather than the layout: without them the h1's textContent
                    was "Businesscomputers.Ready for day one." — which is
                    what a crawler, a screen reader's text mode and an audit
                    all quoted back. */}
                  {c.headlineTop.map((line) => (
                    <span key={line} className="block w-fit text-paper">
                      {tuckStop(line)}{" "}
                    </span>
                  ))}
                  {/* One colour for the whole headline (9 December 2026, the
                    owner's go-ahead): the second line in brand blue was the
                    one-phrase accent frontend-design lists among the commonest
                    tells of a generated page. The line break stays; the photo
                    is the hero's one bold thing. */}
                  <span className="block w-fit text-paper">{tuckStop(c.headlineAccent)}</span>
                </h1>

                {/* One sentence in one colour at every width. From md it was
                  two block spans, the first clause in white and the rest at
                  75%, so the sentence changed colour where the line happened
                  to break and read as a statement with a caption under it.
                  "erhvervs-IT" is kept whole, because a line that ends on
                  "erhvervs-" splits the one term a buyer searches. The
                  measure is narrower at md and lg, where the lit window starts
                  closer to the copy and a full-width line ran onto it. */}
                <p className="home-hero-lead mt-4 max-w-xl text-pretty text-base leading-[1.6] text-paper/85 md:mt-6 md:max-w-md md:text-[clamp(1.0625rem,1.25vw,1.3rem)] md:leading-[1.65] lg:max-w-lg 2xl:max-w-xl">
                  {keepTerm(c.subLead)} {c.sub}
                </p>

                {/* No row of facts here any more. It said "Testet · Nordisk
                  tastatur · Levering" in the panel while the strip a thumb's
                  width below ran the same three with their reasons, so the
                  first screen said them twice; the panel keeps to the claim
                  and the action. */}
              </div>

              {/* The first step of the quote, one tap (24 December 2026, the
                  owner chose it from a demo): the band a buyer picks here is
                  the one the form opens with (ContactForm reads ?antal=). From
                  md only: on a phone it pushed the button down and the second
                  action onto the photograph, and the button there opens the
                  same form, whose first question is this one. The query goes
                  after localePath, which maps a path and not a query. */}
              <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2 max-md:hidden">
                <p id="hero-qty" className="text-sm font-semibold text-paper/85">
                  {c.qty}
                </p>
                <ul aria-labelledby="hero-qty" className="flex gap-2">
                  {QUANTITIES.map((band) => (
                    <li key={band}>
                      <Link
                        href={`${localePath("/tilbud", lang)}?antal=${encodeURIComponent(band)}`}
                        className="plate-sm inline-flex h-11 min-w-[3.5rem] items-center justify-center rounded-lg px-4 text-sm font-semibold tabular-nums text-paper"
                      >
                        {band}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              {/* One primary action. On a phone the second one is a quiet link
                under it rather than a second full-width box of the same
                height, which made two equal bars compete for the thumb. */}
              <div className="home-hero-actions mt-5 flex flex-col gap-1 sm:mt-5 sm:flex-row sm:items-center sm:gap-4">
                {/*
                The same words as the header's button and the closing one,
                from lib/nav.ts. There is one primary action on this site and
                it is worded in one place.
              */}
                <Button href={localePath("/tilbud", lang)} size="lg" className="hero-cta">
                  {ui.bookCall[lang]}
                </Button>
                <Button
                  href={localePath("/produkter", lang)}
                  intent="secondary"
                  size="lg"
                  className="max-sm:min-h-[44px] max-sm:border-transparent max-sm:bg-transparent max-sm:text-paper/85"
                >
                  {c.secondary}
                </Button>
              </div>

              {/* A person beside the action (24 December 2026): a business
                  not trading yet has no reviews to show and invents none, so
                  the first screen shows who answers. The first contact for
                  the page's market, from the panel's team (getTeam). The
                  status line under it is indented to the name, so the two
                  read as one note. From md: a phone's first screen is the
                  claim and the button. */}
              {contact && (
                <div className="mt-7 flex max-w-xl items-center gap-3 border-t border-white/10 pt-5 text-sm text-paper/85 max-md:hidden 2xl:max-w-2xl">
                  <TeamAvatar member={contact} lang={lang} size={36} tone="plate" className="h-9 w-9 flex-none" />
                  <span>
                    {c.talkTo} <span className="font-semibold text-paper">{contact.name}</span>,{" "}
                    {contact.role[lang].toLowerCase()}
                  </span>
                </div>
              )}

              <p className="home-hero-status mt-4 max-w-xl text-pretty md:mt-2 md:pl-12 text-[0.8125rem] leading-[1.55] text-paper/75 sm:mt-5 md:max-w-md lg:max-w-xl 2xl:max-w-2xl max-md:[@media(max-height:600px)]:hidden">
                {c.status}{" "}
                <Link
                  href={localePath("/handelsbetingelser", lang)}
                  rel="terms-of-service"
                  className="whitespace-nowrap font-semibold text-paper/85 underline decoration-paper/40 underline-offset-4 hover:text-paper"
                >
                  {c.statusLink}
                </Link>
              </p>
            </div>
          </Container>
        </div>
      </div>

      <FeatureStrip lang={lang} />
    </section>
  );
}
