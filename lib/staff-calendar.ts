/*
 * An employee's shifts as a calendar file (29 November 2026), the "add to my
 * calendar" the large planning apps give: the phone's own calendar opens it
 * and adds every shift. A file, not a subscription: a subscription address
 * would have to carry a secret in the URL that any calendar server could
 * keep, and the shifts would then be outside the clock's three gates. The
 * employee downloads it again after the plan changes; the clock says when.
 *
 * Times are Copenhagen wall-clock times with the zone named and described,
 * which every calendar app reads the same way.
 */

export type CalendarShift = {
  date: string;
  start: string;
  end: string;
  break: number;
  note: string | null;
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
  value.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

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

export function shiftsCalendar(
  shifts: CalendarShift[],
  owner: number,
  stamp: Date,
  title: string,
): string {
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
    ...TIMEZONE,
  ];
  for (const shift of shifts) {
    const detail = [shift.break ? `Pause ${shift.break} min.` : "", shift.note ?? ""].filter(
      Boolean,
    );
    lines.push(
      "BEGIN:VEVENT",
      `UID:${shift.date}.${owner}@kestro.dk`,
      `DTSTAMP:${now}`,
      `DTSTART;TZID=Europe/Copenhagen:${local(shift.date, shift.start)}`,
      `DTEND;TZID=Europe/Copenhagen:${local(shift.date, shift.end)}`,
      `SUMMARY:${escape(title)}`,
      ...(detail.length ? [`DESCRIPTION:${escape(detail.join(". "))}`] : []),
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
