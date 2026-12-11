import Link from "next/link";
import Container from "./Container";
import MarkTile from "./MarkTile";
import { type CraftMarkName } from "./CraftMark";
import { localePath, type Lang, type Localized } from "@/lib/i18n";

export type RolloutPhase = {
  /** When it happens: "Uge 1", "Efter accept". */
  step: Localized;
  title: Localized;
  body: Localized;
  mark: CraftMarkName;
  link?: { href: string; label: Localized };
};

/*
 * A fleet delivery, step by step (2 December 2026). This was a sticky 3D
 * laptop that turned as the steps scrolled past, in a dark field half a
 * screen wide; the owner called it ridiculous, and on a phone it was a
 * poster above five steps a screen apart. Now it is what CLAUDE.md asks of
 * a list of steps: a spine. Down the left on a phone, and from lg in the
 * right-hand column under the lead, the heading held on the left as on
 * every split section; a rail across from xl, the five steps as columns.
 * Each is a mark, when, what and one or two sentences.
 */
export default function FleetRollout({
  lang,
  title,
  lead,
  phases,
  id = "fleet-rollout",
  journey = "fleet",
}: {
  lang: Lang;
  title: string;
  /** Beside the heading from lg; a spine whose steps say it all has none. */
  lead?: string;
  phases: RolloutPhase[];
  /** The heading is `${id}-title`, a step `${id}-step-n`, or the fleet's own
   * `fleet-phase-n` addresses, which pages link to. */
  id?: string;
  /** Names the section for its page's checks: `data-fleet-journey` or
   * `data-sell-journey`. */
  journey?: "fleet" | "sell";
}) {
  const titleId = `${id}-title`;
  const stepId = (n: number) => (journey === "fleet" ? `fleet-phase-${n}` : `${id}-step-${n}`);
  return (
    <section
      className="border-t border-white/10 py-10 sm:py-20"
      {...{ [`data-${journey}-journey`]: "" }}
      aria-labelledby={titleId}
    >
      <Container>
        <div className="split rollout-split">
          <h2
            id={titleId}
            className="scroll-mt-28 text-balance font-display t-h2 font-extrabold tracking-display text-paper"
          >
            {title}
          </h2>
          {lead && (
            <p className="mt-4 max-w-2xl text-base leading-[1.75] text-paper/75 lg:mt-0">{lead}</p>
          )}

          {/* As many columns as steps on the rail from xl: the fleet's five,
              the sell page's four (11 December 2026). */}
          <ol
            className="fleet-timeline mt-10 sm:mt-14 lg:mt-10"
            style={{ "--steps": phases.length } as React.CSSProperties}
          >
            {phases.map((phase, index) => (
              <li
                key={phase.title.da}
                id={stepId(index + 1)}
                className="fleet-step"
                data-journey-step
              >
                <MarkTile name={phase.mark} size="md" className="relative z-10 flex-none" />
                <div className="min-w-0">
                  <p className="flex items-baseline gap-2 text-sm font-semibold text-brand-300">
                    <span className="tabular-nums text-paper/75">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {phase.step[lang]}
                  </p>
                  <h3 className="mt-1.5 text-balance font-display text-lg font-bold tracking-tight text-paper">
                    {phase.title[lang]}
                  </h3>
                  <p className="mt-2 text-sm leading-[1.65] text-paper/75">{phase.body[lang]}</p>
                  {phase.link && (
                    <Link
                      href={localePath(phase.link.href, lang)}
                      className="mt-1 inline-flex min-h-[44px] items-center text-sm font-semibold text-brand-300 underline decoration-brand-300/40 underline-offset-4 hover:text-paper hover:decoration-paper"
                    >
                      {phase.link.label[lang]}
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </Container>
    </section>
  );
}
