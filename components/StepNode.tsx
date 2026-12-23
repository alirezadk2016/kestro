/*
 * A step's number where its route runs (round 22, 23 December 2026).
 *
 * The spines on the front page, /ydelser and the fleet page stood a mark
 * tile on every station: an icon in a lit square over each step is the
 * stock feature-row of a generated page, and it said less than the one
 * thing a step has that a feature does not, its place in the order. The
 * node is that number, in a hairline ring, the same 44 and 56px the tiles
 * were so every line still meets it where it did.
 *
 * Hidden from screen readers: the steps are an <ol>, which already says
 * the number.
 */
const SIZE = {
  /* A list's numbers inside a panel, beside 14px text (round 27). */
  sm: "h-6 w-6 text-xs",
  md: "h-11 w-11 text-base",
  lg: "h-14 w-14 text-xl",
} as const;

export default function StepNode({
  n,
  size = "md",
  className = "",
}: {
  n: number;
  size?: keyof typeof SIZE;
  className?: string;
}) {
  return (
    <span aria-hidden="true" className={`step-node font-display ${SIZE[size]} ${className}`}>
      {n}
    </span>
  );
}
