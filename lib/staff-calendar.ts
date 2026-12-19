/*
 * An employee's shifts in the calendar format (29 November 2026), two ways:
 *
 *   A file, downloaded once from the employee's own page, which the phone's
 *   calendar opens and adds.
 *
 *   A subscription (30 November 2026, the owner's request): the calendar app
 *   fetches the same text again by itself from the employee's calendar link
 *   (lib/staff-auth.ts), so a shift added appears and one removed disappears
 *   without the employee doing anything. REFRESH-INTERVAL and
 *   X-PUBLISHED-TTL ask for an hourly fetch; Apple's and Microsoft's
 *   calendars read them, Google's fetches on its own schedule.
 *
 * Times are Copenhagen wall-clock times with the zone named and described,
 * which every calendar app reads the same way. Each shift keeps the same UID
 * (its day and the employee's number: one shift a day), so a moved shift
 * replaces itself rather than appearing twice.
 */

export type CalendarShift = {
  date: string;
  start: string;
  end: string;
  break: number;
  note: string | null;
  /** The shift type's name, when it has one: "Dag", "Tidlig". */
  type?: string | null;
  /** The day's task, when it has one: "Kasse". */
  task?: string | null;
};

const TIMEZONE = [
  "BEGIN:VTIMEZONE",
  "TZID:Europe/Copenhagen",
  "BEGIN:DAYLIGHT",
  "TZOFFSETFROM:+0100",
  "TZOFFSETTO:+0200",
  "TZNAME:CEST",
  "DTSTART:19700329T020000",
  "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
  "END:DAYLIGHT",
  "BEGIN:STANDARD",
  "TZOFFSETFROM:+0200",
  "TZOFFSETTO:+0100",
  "TZNAME:CET",
  "DTSTART:19701025T030000",
  "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
  "END:STANDARD",
  "END:VTIMEZONE",
];

/** Text as a calendar field: commas, semicolons, backslashes and newlines escaped. */
const escape = (value: string) =>
  value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

const local = (date: string, time: string) =>
  `${date.replace(/-/g, "")}T${time.replace(":", "")}00`;

/** Lines longer than 75 octets folded, as the calendar format asks. */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  for (const char of line) {
    if (new TextEncoder().encode(current + char).length > (parts.length ? 74 : 75)) {
      parts.push(current);
      current = char;
    } else current += char;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/* A shift's break and the joint between its type and task in the
   employee's language (19 December 2026: a Persian employee's phone
   calendar said "Pause 30 min." under a Danish title). The caller gives
   the title and the type's name already in that language. */
const WORDS = {
  da: { pause: (minutes: number) => `Pause ${minutes} min.`, joint: ", " },
  en: { pause: (minutes: number) => `Break ${minutes} min`, joint: ", " },
  fa: { pause: (minutes: number) => `استراحت ${minutes} دقیقه`, joint: "، " },
} as const;

export function shiftsCalendar(
  shifts: CalendarShift[],
  owner: number,
  stamp: Date,
  title: string,
  options: { refresh?: boolean; lang?: "da" | "en" | "fa" } = {},
): string {
  const words = WORDS[options.lang ?? "da"];
  const now = stamp
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z$/, "Z");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Kestro//Stempelur//DA",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escape(title)}`,
    ...(options.refresh ? ["REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H"] : []),
    ...TIMEZONE,
  ];
  for (const shift of shifts) {
    const detail = [shift.break ? words.pause(shift.break) : "", shift.note ?? ""].filter(
      Boolean,
    );
    lines.push(
      "BEGIN:VEVENT",
      `UID:${shift.date}.${owner}@kestro.dk`,
      `DTSTAMP:${now}`,
      `DTSTART;TZID=Europe/Copenhagen:${local(shift.date, shift.start)}`,
      `DTEND;TZID=Europe/Copenhagen:${local(shift.date, shift.end)}`,
      `SUMMARY:${escape(
        [shift.type, shift.task].some(Boolean)
          ? `${title}: ${[shift.type, shift.task].filter(Boolean).join(words.joint)}`
          : title,
      )}`,
      ...(detail.length ? [`DESCRIPTION:${escape(detail.join(" "))}`] : []),
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
