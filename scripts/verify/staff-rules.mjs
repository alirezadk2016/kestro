import assert from "node:assert/strict";

/*
 * The time clock's rules, on known cases (28 November 2026).
 *
 * lib/staff-time.ts decides every hour on a payslip, so its rules are checked
 * here on dates whose answers are known, without a browser or a database:
 * the holidays, the paired shifts, the breaks, the forgotten clock-out, the
 * eleven-hour rest (between days, not within one), leave, time off in lieu, a fixed week, hourly pay, the
 * late start, the day counting begins, and how today counts. Called by
 * scripts/verify/staff.mjs before the browser part.
 */
export async function verifyStaffRules() {
  const t = await import(new URL("../../lib/staff-time.ts", import.meta.url).href);
  const ev = (id, kind, at) => ({
    id,
    kind,
    at,
    source: "phone",
    note: null,
    voided_at: null,
    voided_reason: null,
  });
  const now = new Date("2026-11-28T12:00:00Z"); // a Saturday
  const contract = {
    country: "DK",
    weekly_minutes: 37 * 60,
    started_on: "2026-01-01",
    ended_on: null,
  };

  /* Holidays: Easter 2026 is 5 April, 2027 is 28 March; Norway adds 17 May. */
  const dk = t.holidays(2026, "DK");
  assert.equal(dk.get("2026-04-05"), "Påskedag");
  assert.equal(dk.get("2026-04-03"), "Langfredag");
  assert.equal(dk.get("2026-05-14"), "Kristi himmelfartsdag");
  assert.equal(dk.get("2026-05-25"), "2. pinsedag");
  assert.ok(!dk.has("2026-05-01"), "1 May is not a Danish statutory holiday");
  assert.equal(t.holidays(2026, "NO").get("2026-05-17"), "Grunnlovsdag");
  assert.equal(t.holidays(2027, "DK").get("2027-03-28"), "Påskedag");

  /* Wall-clock times across daylight saving. */
  assert.equal(
    t.copenhagenInstant("2026-11-28", "08:15").toISOString(),
    "2026-11-28T07:15:00.000Z",
  );
  assert.equal(
    t.copenhagenInstant("2026-07-01", "08:15").toISOString(),
    "2026-07-01T06:15:00.000Z",
  );
  assert.equal(t.isoWeek("2026-11-28"), 48);

  /* A day of 08:00–16:30 with half an hour's lunch is eight hours. */
  const day = [
    ev(1, "in", "2026-11-23T07:00:00Z"),
    ev(2, "break_start", "2026-11-23T11:00:00Z"),
    ev(3, "break_end", "2026-11-23T11:30:00Z"),
    ev(4, "out", "2026-11-23T15:30:00Z"),
  ];
  let s = t.summarize("2026-11-23", "2026-11-29", day, [], contract, now);
  assert.equal(s.days[0].workedMinutes, 480);
  assert.equal(s.days[0].breakMinutes, 30);
  assert.equal(s.days[0].expectedMinutes, 444, "37 hours over five days is 7:24");
  assert.equal(s.balanceMinutes, 480 - 5 * 444, "Tuesday to Friday owe, Saturday does not");

  /* Holiday neutral, time off in lieu spends the balance. */
  const holiday = [
    {
      id: "a",
      kind: "ferie",
      from_date: "2026-11-24",
      to_date: "2026-11-27",
      half_day: false,
      status: "approved",
      note: null,
    },
  ];
  assert.equal(
    t.summarize("2026-11-23", "2026-11-29", day, holiday, contract, now).balanceMinutes,
    36,
  );
  assert.equal(
    t.summarize(
      "2026-11-23",
      "2026-11-29",
      day,
      [{ ...holiday[0], kind: "afspadsering" }],
      contract,
      now,
    ).balanceMinutes,
    36 - 4 * 444,
  );

  /* A forgotten clock-out counts nothing and is flagged; an open break ends at clock-out. */
  s = t.summarize(
    "2026-11-24",
    "2026-11-24",
    [ev(5, "in", "2026-11-24T07:00:00Z")],
    [],
    contract,
    now,
  );
  assert.deepEqual(s.days[0].flags, ["missing_end"]);
  assert.equal(s.days[0].workedMinutes, 0);
  assert.equal(
    t.buildShifts(
      [
        ev(6, "in", "2026-11-25T07:00:00Z"),
        ev(7, "break_start", "2026-11-25T11:00:00Z"),
        ev(8, "out", "2026-11-25T12:00:00Z"),
      ],
      now,
    )[0].workedMinutes,
    240,
  );

  /* Eleven hours' rest. */
  s = t.summarize(
    "2026-11-23",
    "2026-11-24",
    [
      ev(14, "in", "2026-11-23T13:00:00Z"),
      ev(15, "out", "2026-11-23T21:00:00Z"),
      ev(16, "in", "2026-11-24T05:00:00Z"),
      ev(17, "out", "2026-11-24T13:00:00Z"),
    ],
    [],
    contract,
    now,
  );
  assert.deepEqual(s.days[1].flags, ["short_rest"]);

  /* Out for lunch and back in is one working day, not too little rest. */
  s = t.summarize(
    "2026-11-23",
    "2026-11-23",
    [
      ev(18, "in", "2026-11-23T07:00:00Z"),
      ev(19, "out", "2026-11-23T11:00:00Z"),
      ev(24, "in", "2026-11-23T11:45:00Z"),
      ev(25, "out", "2026-11-23T15:30:00Z"),
    ],
    [],
    contract,
    now,
  );
  assert.deepEqual(s.days[0].flags, [], "a split day is not short rest");
  assert.equal(s.days[0].workedMinutes, 240 + 225);

  /* A fixed week: Monday to Thursday 08:00–16:00 with 30 minutes, Friday 08:00–12:00. */
  const schedule = t.parseSchedule({
    1: { start: "08:00", end: "16:00", break: 30 },
    2: { start: "08:00", end: "16:00", break: 30 },
    3: { start: "08:00", end: "16:00", break: 30 },
    4: { start: "08:00", end: "16:00", break: 30 },
    5: { start: "08:00", end: "12:00", break: 0 },
  });
  assert.equal(t.scheduleWeeklyMinutes(schedule), 4 * 450 + 240);
  const fixed = { ...contract, schedule, weekly_minutes: t.scheduleWeeklyMinutes(schedule) };
  assert.equal(t.expectedMinutes("2026-11-23", fixed), 450, "Monday by the schedule");
  assert.equal(t.expectedMinutes("2026-11-27", fixed), 240, "Friday by the schedule");
  assert.equal(t.expectedMinutes("2026-11-28", fixed), 0, "Saturday off");
  assert.equal(
    t.expectedMinutes("2026-12-25", fixed),
    0,
    "Christmas Day is a holiday whatever the schedule",
  );
  assert.equal(
    t.parseSchedule({ 1: { start: "16:00", end: "08:00", break: 0 } }),
    null,
    "an end before the start is refused",
  );
  assert.equal(
    t.parseSchedule({ 1: { start: "08:00", end: "09:00", break: 60 } }),
    null,
    "a break as long as the day is refused",
  );

  /* Late: in at 08:15 against an 08:00 start is late; 08:09 is within the grace. */
  s = t.summarize(
    "2026-11-23",
    "2026-11-24",
    [
      ev(20, "in", "2026-11-23T07:15:00Z"),
      ev(21, "out", "2026-11-23T15:00:00Z"),
      ev(22, "in", "2026-11-24T07:09:00Z"),
      ev(23, "out", "2026-11-24T15:00:00Z"),
    ],
    [],
    fixed,
    now,
  );
  assert.ok(s.days[0].flags.includes("late"), "08:15 is late");
  assert.ok(!s.days[1].flags.includes("late"), "08:09 is not");

  /* Hourly: no norm, the balance is what was worked. */
  const hourly = { ...contract, employment: "timeloen" };
  s = t.summarize("2026-11-23", "2026-11-29", day, [], hourly, now);
  assert.equal(s.owedMinutes, 0);
  assert.equal(s.balanceMinutes, 480);

  /* Counting starts on the day the employee was added, not years before. */
  assert.equal(t.countsFrom("2023-03-01", "2026-11-26T10:00:00Z"), "2026-11-26");
  assert.equal(t.countsFrom("2026-12-01", "2026-11-26T10:00:00Z"), "2026-12-01");
  const added = { ...contract, started_on: "2023-03-01", counts_from: "2026-11-26" };
  assert.equal(
    t.summarize("2026-11-23", "2026-11-25", [], [], added, now).owedMinutes,
    0,
    "nothing owed before the clock started",
  );

  /* Today owes nothing until it is over, but overtime shows at once. */
  const wednesday = new Date("2026-11-25T10:00:00Z");
  s = t.summarize(
    "2026-11-25",
    "2026-11-25",
    [ev(30, "in", "2026-11-25T07:00:00Z")],
    [],
    contract,
    wednesday,
  );
  assert.equal(s.days[0].owedMinutes, 444, "today's norm is shown");
  assert.equal(s.balanceMinutes, 0, "but not yet owed");
  const late = new Date("2026-11-25T17:00:00Z");
  s = t.summarize(
    "2026-11-25",
    "2026-11-25",
    [ev(31, "in", "2026-11-25T07:00:00Z")],
    [],
    contract,
    late,
  );
  assert.equal(s.balanceMinutes, 600 - 444, "past the norm, the overtime counts during the day");

  assert.equal(t.formatMinutes(-65), "−1:05");
  assert.equal(t.decimalHours(444), "7,40");
}
