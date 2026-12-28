import Link from "next/link";
import Container from "./Container";
import Logo from "./Logo";
import { buttonClass } from "./Button";
import SearchLauncher from "./SearchLauncher";

/*
 * What a visitor sees at a URL that does not exist.
 *
 * Bilingual on purpose. A 404 is reached from a stale link, a typo or a
 * scanner, and none of those carry a language: the path may have no /en
 * prefix and still have been meant in English, and guessing wrong makes a
 * dead end feel like two. Both languages, in the site's own order, costs four
 * short lines.
 *
 * It offers routes out rather than only a way back. "Return to the front page"
 * is the least useful thing you can say to someone who arrived looking for a
 * specific machine — the five links below are the five places a mistyped or
 * moved URL was most likely aiming at.
 */
const ways = [
  { href: "/produkter", da: "Produkter", en: "Products" },
  { href: "/priser", da: "Priser", en: "Pricing" },
  { href: "/ydelser", da: "Ydelser", en: "Services" },
  { href: "/vejledninger", da: "Viden", en: "Knowledge" },
  { href: "/flaadeloesninger", da: "Flådeløsninger", en: "Fleet solutions" },
  { href: "/kontakt", da: "Kontakt", en: "Contact" },
];

export default function NotFoundPanel() {
  return (
    <>
      {/* The bar the rest of the site has, without the navigation: there is
          no language to draw it in. Without it the page carried no name at
          all, and a visitor from a stale link could not tell whose 404 it
          was. */}
      <header className="border-b border-white/10">
        <Container className="flex h-16 items-center sm:h-20">
          <Link
            href="/"
            className="flex min-h-[44px] items-center gap-2.5 font-display text-xl font-extrabold tracking-tight text-paper"
          >
            <Logo className="h-7 w-auto" idPrefix="notfound" />
            Kestro
          </Link>
        </Container>
      </header>
      <main id="indhold">
        <section className="flex min-h-[70vh] items-center py-10 sm:py-20">
          <Container>
            <div className="mx-auto max-w-2xl text-center">
              <p className="mx-auto font-display text-sm font-semibold tabular-nums text-paper/65 leading-[1.6]">
                404
              </p>

              <h1 className="mt-5 text-balance font-display t-h1 font-extrabold tracking-display text-paper">
                Siden blev ikke fundet
              </h1>
              <p className="mx-auto mt-4 text-base leading-[1.75] text-paper/75">
                Siden findes ikke, eller den er flyttet. Prøv et af linkene herunder, eller skriv
                til os – så finder vi det, I leder efter.
              </p>

              {/* Each language a block of its own (round 40, 28 December
                  2026): the buttons read "Til forsiden / Front page" and
                  "Kontakt os / Contact us", two labels joined by a slash in
                  one button, the bilingual template's tell. The Danish block
                  has the search and the buttons; the English one, the
                  second voice, says the same and has its two ways out as
                  links. */}
              <div className="mx-auto mt-9 max-w-md">
                <SearchLauncher lang="da" label="Søg på siden" />
              </div>

              <div className="mt-4 flex flex-col justify-center gap-3 sm:flex-row">
                <Link href="/" className={buttonClass("primary", "lg")}>
                  Til forsiden
                </Link>
                <Link href="/kontakt" className={buttonClass("secondary", "lg")}>
                  Kontakt os
                </Link>
              </div>

              <div lang="en" className="mx-auto mt-10 max-w-md border-t border-white/10 pt-6">
                <p className="text-sm font-semibold text-paper/85">This page could not be found</p>
                <p className="mt-1.5 text-sm leading-[1.7] text-paper/65">
                  The page does not exist or has moved. Try one of the links below, or write to us
                  and we will point you to it.
                </p>
                <p className="mt-2 flex justify-center gap-6 text-sm font-semibold">
                  <Link
                    href="/en"
                    className="inline-flex min-h-[44px] items-center text-brand-300 underline decoration-brand-400/60 underline-offset-4 hover:text-paper"
                  >
                    Front page
                  </Link>
                  <Link
                    href="/en/contact"
                    className="inline-flex min-h-[44px] items-center text-brand-300 underline decoration-brand-400/60 underline-offset-4 hover:text-paper"
                  >
                    Contact us
                  </Link>
                </p>
              </div>

              <ul className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-3 border-t border-white/10 pt-7">
                {ways.map((way) => (
                  <li key={way.href}>
                    <Link
                      href={way.href}
                      className="inline-flex min-h-[44px] items-center text-sm font-medium text-paper/75 transition hover:text-paper"
                    >
                      {way.da}
                      <span aria-hidden="true" className="px-1.5 text-paper/55">
                        /
                      </span>
                      {way.en}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </Container>
        </section>
      </main>
    </>
  );
}
