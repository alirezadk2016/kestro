/*
 * Column spans that fill every row of a card grid (5 December 2026).
 *
 * A shelf of four cards in three columns left one card alone under three,
 * and seven left one under six: on a desktop the last row read as something
 * missing. The grid is twelve columns from lg; this picks three or four to
 * a row, whichever leaves no hole, and when neither does, widens the last
 * row's cards to share it (five: three, then two halves; seven: four, then
 * three thirds). From md to lg the grid is two columns, and an odd last
 * card takes both.
 *
 * Class names are written out whole so Tailwind finds them.
 */
const LG: Record<number, string> = {
  1: "lg:col-span-12",
  2: "lg:col-span-6",
  3: "lg:col-span-4",
  4: "lg:col-span-3",
};

function perRow(count: number): number {
  if (count <= 4) return count;
  if (count % 3 === 0) return 3;
  if (count % 4 === 0) return 4;
  if (count % 3 === 2) return 3;
  if (count % 4 === 3) return 4;
  if (count % 4 === 2) return 4;
  return 3;
}

/** The grid's own classes: two columns from md, twelve from lg. */
export const FILL_GRID = "md:grid md:grid-cols-2 md:gap-4 lg:grid-cols-12";

/** The span classes for the card at `index` of `count`. */
export function fillSpan(index: number, count: number): string {
  const row = perRow(count);
  const lastRowStart = count - (count % row || row);
  const inLastRow = index >= lastRowStart;
  const across = inLastRow ? count - lastRowStart : row;
  const md = count % 2 === 1 && index === count - 1 ? "md:col-span-2" : "";
  return `${md} ${LG[across] ?? LG[3]}`.trim();
}
