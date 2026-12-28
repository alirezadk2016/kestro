/*
 * Ties a number to the unit after it with a no-break space (round 41,
 * 28 December 2026). Vercel's Web Interface Guidelines ask for
 * "10&nbsp;MB"; here "32 GB" broke with the number at the end of one line
 * and the unit starting the next on the T480's lead, and "80 %" left the
 * per cent sign alone at the start of a line in the battery guide.
 *
 * Only for text as it is drawn. The data keeps ordinary spaces, so search,
 * titles, descriptions and structured data read as they always have.
 */
const UNITS = [
  "GB",
  "TB",
  "MB",
  "KB",
  "GHz",
  "MHz",
  "Hz",
  "W",
  "Wh",
  "mWh",
  "mAh",
  "kg",
  "mm",
  "cm",
  "DKK",
  "NOK",
  "EUR",
  "kr\\.",
  "kr",
  "%",
  "tommer",
  "inch",
  "kerner",
  "tråde",
  "cores",
  "threads",
  "enheder",
  "units",
  "stk\\.",
  "dage",
  "days",
  "uger",
  "weeks",
  "måneder",
  "months",
  "år",
  "years",
  "timer",
  "hours",
  "minutter",
  "minutes",
  "sekunder",
  "seconds",
];

const TIE = new RegExp(`(\\d) (${UNITS.join("|")})(?=$|[\\s.,;:!?)»”"'/–-])`, "g");

export function tie(text: string): string;
export function tie(text: string | undefined): string | undefined;
export function tie(text: string | undefined): string | undefined {
  return text === undefined ? text : text.replace(TIE, "$1\u00a0$2");
}
