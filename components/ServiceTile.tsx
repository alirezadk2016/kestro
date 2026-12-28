import ForgedPanel from "@/components/ForgedPanel";

/*
 * A card that goes somewhere, and looks like it.
 *
 * The grids on this site were <div>s: flat, inert, and with the explanation
 * they were summarising nowhere on the page. A visitor reading "Batteriskift —
 * batteriet er en af de billigste dele at skifte" has an obvious next
 * question, and the tile is where it gets asked, so the tile is where the
 * answer has to be one click away.
 *
 * The material is ForgedPanel, which carries its own reasoning. What matters
 * here is that the whole card is one link — not a card
 * with a link in the corner, which is forty pixels of target on a phone where
 * there could be two hundred.
 *
 * `headingLevel` is not styling. On /reparation these sit under "Hvad vi
 * laver", so the card titles are h3; on /ydelser the grid is the first thing
 * under the h1, so they are h2. Hard-coding h3 made that page skip a level and
 * the content gate failed the build for it, which is the gate working — a
 * heading level is part of the page's outline, and the outline is what an
 * audit and a screen reader both read.
 */
export default function ServiceTile({
  href,
  title,
  summary,
  prompt,
  headingLevel = 3,
}: {
  href: string;
  title: string;
  summary: string;
  /** "Læs mere". Always shown since round 40; hover brightens it. */
  prompt: string;
  /** Whatever keeps the page's outline unbroken where the grid sits. */
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";

  /* No mark (round 22, 23 December 2026). An icon in a square beside or
     above the heading is the card every generated page ships, and here the
     heading already names the service: the card is an entry in a list,
     its title, one sentence and where it goes. */
  return (
    <ForgedPanel href={href}>
      <div className="flex min-w-0 flex-1 flex-col">
        <Heading className="text-base font-semibold leading-snug text-paper group-hover:text-brand-200">
          {title}
        </Heading>
        <p className="mt-1.5 text-sm leading-[1.6] text-paper/75">{summary}</p>
        <span className="tile-prompt mt-auto inline-flex items-center gap-1.5 pt-3 text-xs font-semibold text-brand-300">
          {prompt}
        </span>
      </div>
    </ForgedPanel>
  );
}
