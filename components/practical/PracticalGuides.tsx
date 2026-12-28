import Image from "next/image";
import Link from "next/link";
import { ChevronDown } from "lucide-react";

import Container from "@/components/Container";
import { localePath, type Lang } from "@/lib/i18n";
import { getPracticalGuide, type PracticalGuide } from "@/lib/practical-guides";
import styles from "./practical.module.css";
import { tie } from "@/lib/typography";

/*
 * The eight guides as two rows of four (27 November 2026).
 *
 * The first four had AI-generated photographs of components, and they went:
 * a picture on this site is a real one or none. Without them the directory of
 * one large picture and three thumbnails had nothing to arrange, so both rows
 * are text panels now: checks first, led by the one to start with, then faults
 * and setup.
 */
const ROWS: { id: "check" | "faults"; slugs: string[] }[] = [
  {
    id: "check",
    slugs: ["langsom-computer", "tjek-batterikapacitet", "tjek-ram-forbrug", "hdd-eller-ssd"],
  },
  {
    id: "faults",
    slugs: [
      "baerbar-larmer-eller-bliver-varm",
      "overfoer-filer-til-ny-pc",
      "computer-gaar-ned",
      "dansk-tastatur-paa-importeret-computer",
    ],
  },
];
const FEATURED = "langsom-computer";

export default function PracticalGuides({ lang }: { lang: Lang }) {
  const c =
    lang === "da"
      ? {
          title: "Praktiske guides",
          intro:
            "Det, du selv kan tjekke og ordne i Windows: batteriet, RAM, drevet, en langsom eller varm maskine, nedbrud, filer til en ny pc og dansk tastatur.",
          check: "Tjek din computer",
          faults: "Fejl og opsætning",
          feature: "Start her, hvis du er i tvivl",
        }
      : {
          title: "Practical guides",
          intro:
            "What you can check and fix yourself in Windows: the battery, the RAM, the drive, a slow or hot machine, crashes, files for a new PC and a Danish keyboard.",
          check: "Check your computer",
          faults: "Faults and setup",
          feature: "Start here if you are unsure",
        };

  return (
    <section
      id="praktiske-guides"
      aria-labelledby="practical-title"
      className={styles.hub}
      data-search-group
    >
      <Container>
        <div className={styles.sectionHeading}>
          <div>
            <h2
              id="practical-title"
              className="font-display t-h2 font-extrabold tracking-display text-ink-900"
            >
              {c.title}
            </h2>
          </div>
          <p className="text-base leading-7 text-ink-600">{c.intro}</p>
        </div>
        {ROWS.map((row, index) => (
          <div key={row.id} data-search-group>
            <h3
              className={`${index ? "mt-10" : ""} font-display t-h3 font-bold tracking-tight text-ink-900`}
            >
              {c[row.id]}
            </h3>
            <ul className={styles.moreList}>
              {row.slugs
                .map((slug) => getPracticalGuide(slug) as PracticalGuide)
                .map((guide) => {
                  const featured = guide.slug === FEATURED;
                  return (
                    <li
                      key={guide.slug}
                      data-search={`${guide.title[lang]} ${guide.summary[lang]} ${c[row.id]}`.toLocaleLowerCase(lang)}
                    >
                      <Link
                        href={localePath(`/vejledninger/${guide.slug}`, lang)}
                        className={`${styles.quickGuide} ${styles.quickGuideText} ${featured ? styles.quickGuideFeatured : "tilt-sheen-ink"} tilt-card tilt-on-light`}
                        data-tilt
                      >
                        <div className={styles.quickCopy}>
                          {featured && <p className={styles.kicker}>{c.feature}</p>}
                          <h4 className="font-display text-base font-bold leading-snug sm:text-lg">
                            {guide.title[lang]}
                          </h4>
                          <p>{tie(guide.summary[lang])}</p>
                        </div>
                      </Link>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
        {/* The one question on the hub that is not a guide (the owner's, 11
            December 2026). It wore the browser's own triangle on a hairline,
            4px off the cards' edge, the only bare disclosure on the site: now
            the same sheet and chevron as every question on a light band. */}
        {/* Its text on the cards' text line: their 1px border plus 16px
            padding below lg and 20px from it (practical.module.css). */}
        <details data-search-hide className="sheet group mt-8 px-[17px] text-ink-900 lg:px-[21px]">
          <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 py-3.5 [&::-webkit-details-marker]:hidden">
            <h3 className="text-base font-semibold leading-snug text-ink-900 group-open:text-brand-700 group-hover:text-brand-700">
              {lang === "da"
                ? "Hvad gør den røde knap på en ThinkPad?"
                : "What does the red button on a ThinkPad do?"}
            </h3>
            <ChevronDown
              className="h-5 w-5 flex-none text-ink-600 transition-transform duration-200 group-open:rotate-180"
              strokeWidth={2}
              aria-hidden="true"
            />
          </summary>
          <div className="flex max-w-2xl items-center gap-5 pb-5">
            <Image
              src="/thinkpad-t480-trackpoint.webp"
              width={120}
              height={83}
              alt={
                lang === "da"
                  ? "Den røde TrackPoint midt på tastaturet af en Lenovo ThinkPad T480"
                  : "The red TrackPoint in the middle of a Lenovo ThinkPad T480 keyboard"
              }
              className="w-24 flex-none rounded-sm"
            />
            <p className="text-base leading-[1.7] text-ink-700">
              {lang === "da"
                ? "Tryk let på TrackPoint i den retning, markøren skal bevæge sig. Brug knapperne over pegefeltet til at klikke."
                : "Press the TrackPoint gently in the direction you want the pointer to move. Click with the buttons above the touchpad."}
            </p>
          </div>
        </details>
      </Container>
    </section>
  );
}
