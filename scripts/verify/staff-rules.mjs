import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/*
 * The time clock's rules, on known cases (28 November 2026).
 *
 * lib/staff-time.ts decides every hour on a payslip, so its rules are checked
 * here on dates whose answers are known, without a browser or a database:
 * the holidays, the paired shifts, the breaks, the forgotten clock-out, the
 * eleven-hour rest (between days, not within one), the shift plan, the
 * seventh day without a day off, the 48-hour average, Danish holiday, leave,
 * time off in lieu, a fixed week, hourly pay, the late start and the early
 * finish, the reason asked for at the clock, the day counting begins, and how
 * today counts. Called by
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

  /* Overnight hours belong to the clock-in day, also when a payroll month ends. */
  const overnight = [ev(90, "in", "2026-10-31T21:00:00Z"), ev(91, "out", "2026-11-01T05:00:00Z")];
  assert.equal(
    t.summarize("2026-10-01", "2026-10-31", overnight, [], contract, now).workedMinutes,
    480,
    "an October shift keeps the hours worked after midnight in November",
  );
  assert.equal(
    t.summarize("2026-11-01", "2026-11-30", overnight, [], contract, now).workedMinutes,
    0,
    "the following payroll month does not count the same shift again",
  );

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

  /* Left early: the last clock-out more than ten minutes before the planned end. */
  s = t.summarize(
    "2026-11-23",
    "2026-11-24",
    [
      ev(24, "in", "2026-11-23T07:00:00Z"),
      ev(25, "out", "2026-11-23T14:30:00Z"),
      ev(26, "in", "2026-11-24T07:00:00Z"),
      ev(27, "out", "2026-11-24T14:55:00Z"),
    ],
    [],
    fixed,
    now,
  );
  assert.ok(s.days[0].flags.includes("early"), "15:30 against 16:00 is early");
  assert.ok(!s.days[1].flags.includes("early"), "15:55 is within the grace");

  /* The reason asked for at the clock (29 November 2026). The plan is a
     shift 08:00 to 16:00 on Monday 23 November; Copenhagen is UTC+1. */
  const shiftDay = {
    ...contract,
    planned: { "2026-11-23": { start: "08:00", end: "16:00", break: 30 } },
  };
  const at = (iso) => new Date(iso);
  assert.deepEqual(t.deviationFor("in", at("2026-11-23T07:25:00Z"), [], shiftDay), {
    deviation: "late",
    minutes: 25,
  });
  assert.equal(t.deviationFor("in", at("2026-11-23T07:08:00Z"), [], shiftDay), null, "within ten");
  const morning = [ev(30, "in", "2026-11-23T07:00:00Z")];
  assert.deepEqual(t.deviationFor("out", at("2026-11-23T13:00:00Z"), morning, shiftDay), {
    deviation: "early",
    minutes: 120,
  });
  assert.equal(t.deviationFor("out", at("2026-11-23T15:10:00Z"), morning, shiftDay), null);
  assert.deepEqual(t.deviationFor("out", at("2026-11-23T16:00:00Z"), morning, shiftDay), {
    deviation: "overtime",
    minutes: 60,
  });
  const lunch = [...morning, ev(31, "out", "2026-11-23T11:00:00Z")];
  assert.equal(
    t.deviationFor("in", at("2026-11-23T12:00:00Z"), lunch, shiftDay),
    null,
    "back from a split is not late",
  );
  assert.equal(
    t.deviationFor("out", at("2026-11-23T13:00:00Z"), [], shiftDay),
    null,
    "nothing to close",
  );
  /* Without a plan: only time past the day's norm (7:24) is asked about. */
  const plain = [ev(32, "in", "2026-11-24T06:00:00Z")];
  assert.deepEqual(t.deviationFor("out", at("2026-11-24T15:00:00Z"), plain, contract), {
    deviation: "overtime",
    minutes: 540 - 444,
  });
  assert.equal(t.deviationFor("out", at("2026-11-24T13:30:00Z"), plain, contract), null);
  assert.equal(
    t.deviationFor("in", at("2026-11-24T11:00:00Z"), [], contract),
    null,
    "no plan, no late",
  );
  /* Hourly staff are asked only on a day with a shiftDay shift. */
  assert.equal(
    t.deviationFor("out", at("2026-11-24T15:00:00Z"), plain, {
      ...contract,
      employment: "timeloen",
    }),
    null,
  );
  assert.equal(
    t.deviationFor("in", at("2026-11-23T07:25:00Z"), [], { ...shiftDay, employment: "timeloen" })
      ?.deviation,
    "late",
  );
  /* A clock-out after midnight belongs to the day the shift began. */
  const evening = {
    ...contract,
    planned: { "2026-11-23": { start: "14:00", end: "23:30", break: 30 } },
  };
  assert.deepEqual(
    t.deviationFor(
      "out",
      at("2026-11-23T23:30:00Z"),
      [ev(33, "in", "2026-11-23T13:00:00Z")],
      evening,
    ),
    { deviation: "overtime", minutes: 60 },
    "00:30 is an hour past 23:30, not 23 hours early",
  );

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

  /* The shift plan: a planned day is the norm, a planned week's other days are off. */
  const planned = {
    ...fixed,
    planned: {
      "2026-11-30": { start: "10:00", end: "14:00", break: 0 },
      "2026-12-02": { start: "06:00", end: "14:30", break: 30 },
    },
  };
  assert.equal(t.expectedMinutes("2026-11-30", planned), 240, "the planned Monday");
  assert.equal(
    t.expectedMinutes("2026-12-01", planned),
    0,
    "a planned week's unplanned day is off",
  );
  assert.equal(t.expectedMinutes("2026-12-02", planned), 480);
  assert.equal(
    t.expectedMinutes("2026-12-07", planned),
    450,
    "a week with no planned shift keeps the fixed week",
  );
  assert.equal(t.planFor("2026-12-02", planned).start, "06:00");
  assert.equal(t.planFor("2026-12-01", planned), null);
  assert.equal(
    t.expectedMinutes("2026-12-25", {
      ...fixed,
      planned: { "2026-12-25": { start: "08:00", end: "12:00", break: 0 } },
    }),
    240,
    "a shift planned on a holiday is worked",
  );
  s = t.summarize(
    "2026-11-30",
    "2026-11-30",
    [ev(40, "in", "2026-11-30T09:20:00Z"), ev(41, "out", "2026-11-30T13:00:00Z")],
    [],
    planned,
    new Date("2026-12-01T12:00:00Z"),
  );
  assert.ok(s.days[0].flags.includes("late"), "late against the planned start, 10:20 for 10:00");

  /* A seventh day worked in a row, with no day off. */
  const week7 = Array.from({ length: 7 }, (_, i) => [
    ev(50 + i * 2, "in", `2026-11-${String(16 + i).padStart(2, "0")}T07:00:00Z`),
    ev(51 + i * 2, "out", `2026-11-${String(16 + i).padStart(2, "0")}T11:00:00Z`),
  ]).flat();
  s = t.summarize("2026-11-16", "2026-11-22", week7, [], contract, now);
  assert.deepEqual(
    s.days.map((day) => day.flags.includes("no_day_off")),
    [false, false, false, false, false, false, true],
    "only the seventh day is flagged",
  );

  /* The 48-hour average over the 17 weeks before this one. */
  const long = [];
  for (let week = 1; week <= 17; week += 1) {
    const monday = t.addDays("2026-11-23", -7 * week);
    for (let d = 0; d < 5; d += 1) {
      const date = t.addDays(monday, d);
      long.push(ev(1000 + week * 10 + d * 2, "in", `${date}T06:00:00Z`));
      long.push(ev(1001 + week * 10 + d * 2, "out", `${date}T16:00:00Z`));
    }
  }
  assert.equal(t.averageWeeklyMinutes(long, now), 50 * 60, "ten hours a day, five days, is 50");

  /* Danish holiday: 2.08 a month, from 1 September, used where the employee would work. */
  assert.deepEqual(t.holidayYear("2026-11-29"), { start: "2026-09-01", end: "2027-08-31" });
  assert.deepEqual(t.holidayYear("2027-03-01"), { start: "2026-09-01", end: "2027-08-31" });
  const employed = { ...contract, started_on: "2025-01-01" };
  const vacation = [
    {
      id: "v",
      kind: "ferie",
      from_date: "2026-11-23",
      to_date: "2026-11-29",
      half_day: false,
      status: "approved",
      note: null,
    },
  ];
  let balance = t.holidayBalance(employed, vacation, "2026-11-29", 1.5);
  assert.equal(balance.earned, 4.16, "September and October");
  assert.equal(balance.used, 5, "Monday to Friday; the weekend is not a holiday day");
  assert.equal(balance.left, 0.66, "4,16 earned, 1,5 carried over, 5 taken");
  balance = t.holidayBalance({ ...contract, started_on: "2026-10-16" }, [], "2026-11-29");
  assert.equal(balance.earned, 1.07, "half of October: 16 of 31 days");
  assert.equal(t.holidayBalance({ ...employed, country: "NO" }, [], "2026-11-29"), null);

  /* The year's absence by kind, for the overview under Timer: approved only,
     working days only, a half day as a half, cut at the edges asked for. */
  const year = t.absenceDays(
    employed,
    [
      ...vacation,
      { ...vacation[0], id: "s", kind: "syg", from_date: "2026-12-01", to_date: "2026-12-01" },
      {
        ...vacation[0],
        id: "h",
        kind: "syg",
        from_date: "2026-12-02",
        to_date: "2026-12-02",
        half_day: true,
      },
      {
        ...vacation[0],
        id: "p",
        kind: "fri",
        from_date: "2026-12-03",
        to_date: "2026-12-04",
        status: "requested",
      },
      { ...vacation[0], id: "x", kind: "ferie", from_date: "2026-12-28", to_date: "2027-01-05" },
    ],
    "2026-01-01",
    "2026-12-31",
  );
  assert.deepEqual(
    year,
    { ferie: 9, syg: 1.5 },
    "5 in November, 28–31 December (Monday to Thursday), 1,5 sick",
  );

  /* Warnings while planning: leave, a day that does not suit, short rest, a seventh day. */
  const evenings = [
    "2026-11-17",
    "2026-11-18",
    "2026-11-19",
    "2026-11-20",
    "2026-11-21",
    "2026-11-22",
  ].map((date) => ({ date, start: "14:00", end: "22:00" }));
  const warned = t.planWarnings(
    "2026-11-23",
    [
      ...evenings,
      { date: "2026-11-23", start: "06:00", end: "14:00" },
      { date: "2026-11-25", start: "08:00", end: "16:00" },
      { date: "2026-11-26", start: "08:00", end: "16:00" },
    ],
    [{ from_date: "2026-11-25", to_date: "2026-11-25", status: "approved" }],
    [
      { date: "2026-11-26", start: null, end: null },
      { date: "2026-11-23", start: "16:00", end: "20:00" },
    ],
  );
  assert.deepEqual(warned["2026-11-23"], ["rest", "seventh"], "8 hours after 22:00, a 7th day");
  assert.deepEqual(warned["2026-11-25"], ["leave"]);
  assert.deepEqual(warned["2026-11-26"], ["unavailable"]);
  assert.equal(warned["2026-11-24"], undefined, "a day without a shift carries no warning");
  /* "Kan ikke 16:00–20:00" leaves a morning shift alone (the 23rd's warnings
     above are rest and seventh only) and catches one that runs into it. */
  const partly = t.planWarnings(
    "2026-11-23",
    [{ date: "2026-11-23", start: "12:00", end: "16:30" }],
    [],
    [{ date: "2026-11-23", start: "16:00", end: "20:00" }],
  );
  assert.deepEqual(partly["2026-11-23"], ["unavailable"], "a shift into the time");
  assert.equal(
    t.overlapsUnavailable({ start: "08:00", end: "16:00" }, { start: "16:00", end: "20:00" }),
    false,
    "ending as the time starts is not a clash",
  );

  /* Even and odd weeks: ISO week 48 of 2026 starts Monday 23 November. */
  const rule = {
    id: "r",
    weekday: 2,
    weeks: "even",
    start: null,
    end: null,
    from: "2026-11-01",
    until: null,
    note: null,
  };
  assert.equal(t.isoWeek("2026-11-24"), 48);
  assert.equal(t.ruleCovers(rule, "2026-11-24"), true, "Tuesday of week 48, an even week");
  assert.equal(t.ruleCovers(rule, "2026-12-01"), false, "Tuesday of week 49, odd");
  assert.equal(t.ruleCovers(rule, "2026-11-25"), false, "a Wednesday");
  assert.equal(t.ruleCovers({ ...rule, weeks: "odd" }, "2026-12-01"), true);
  assert.equal(t.ruleCovers({ ...rule, until: "2026-11-30" }, "2026-12-08"), false, "after until");
  assert.equal(t.ruleCovers({ ...rule, from: "2026-12-01" }, "2026-11-24"), false, "before from");
  /* 2026 has 53 ISO weeks: week 53 (odd) is followed by week 1 (odd). */
  assert.equal(t.isoWeek("2026-12-29"), 53);
  assert.equal(t.isoWeek("2027-01-05"), 1);
  const between = t.unavailableBetween(
    "2026-11-23",
    "2026-12-06",
    [{ date: "2026-11-27", start: "08:00", end: "12:00" }],
    [{ ...rule, weeks: "all", start: "14:00", end: "18:00" }],
  );
  assert.deepEqual(
    between.map((item) => `${item.date} ${item.start}-${item.end} ${item.repeating}`),
    ["2026-11-24 14:00-18:00 true", "2026-11-27 08:00-12:00 false", "2026-12-01 14:00-18:00 true"],
  );

  /* Push notices (lib/web-push.ts): the encryption against RFC 8291's own
     worked example (Appendix A), byte for byte, and where a subscription
     may point. */
  const push = await import(new URL("../../lib/web-push.ts", import.meta.url).href);
  const b64 = (value) => Buffer.from(value, "base64url");
  const body = push.encryptPayload(
    {
      endpoint: "https://fcm.googleapis.com/fcm/send/example",
      p256dh:
        "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
      auth: "BTBZMqHH6r4Tts7J_aSIgg",
    },
    Buffer.from("When I grow up, I want to be a watermelon"),
    {
      salt: b64("DGv6ra1nlYgDCS1FRnbzlw"),
      serverPrivateKey: b64("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw"),
    },
  );
  assert.equal(
    body.toString("base64url"),
    "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
    "RFC 8291 Appendix A",
  );
  const keysOf = {
    p256dh:
      "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
    auth: "BTBZMqHH6r4Tts7J_aSIgg",
  };
  for (const endpoint of [
    "https://fcm.googleapis.com/fcm/send/abc",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://web.push.apple.com/abc",
    "https://wns2-db5p.notify.windows.com/w/?token=abc",
  ]) {
    assert.equal(push.validTarget({ endpoint, ...keysOf }), true, endpoint);
  }
  for (const endpoint of [
    "http://fcm.googleapis.com/fcm/send/abc",
    "https://fcm.googleapis.com.evil.example/x",
    "https://user:pw@fcm.googleapis.com/x",
    "https://fcm.googleapis.com:8443/x",
    "https://169.254.169.254/latest",
    "https://example.com/push",
    "not a url",
  ]) {
    assert.equal(push.validTarget({ endpoint, ...keysOf }), false, endpoint);
  }
  assert.equal(
    push.validTarget({ endpoint: "https://fcm.googleapis.com/x", p256dh: "AAAA", auth: "AAAA" }),
    false,
    "keys of the wrong length",
  );

  /* The calendar text (lib/staff-calendar.ts): a subscription asks for an
     hourly fetch, a file does not; a note's semicolon, comma and line break
     are escaped (the semicolon was not until 30 November 2026); a shift type
     is in the title; and the UID is the day and the employee's number. */
  const calendar = await import(new URL("../../lib/staff-calendar.ts", import.meta.url).href);
  const shift = {
    date: "2026-12-03",
    start: "08:00",
    end: "16:00",
    break: 30,
    note: "Kasse; lager, og\nmøde",
    type: "Dag",
  };
  const feed = calendar.shiftsCalendar([shift], 7, new Date("2026-11-30T10:00:00Z"), "Vagt", {
    refresh: true,
  });
  assert.match(feed, /\r\nREFRESH-INTERVAL;VALUE=DURATION:PT1H\r\n/);
  assert.match(feed, /\r\nX-PUBLISHED-TTL:PT1H\r\n/);
  assert.match(feed, /\r\nUID:2026-12-03\.7@kestro\.dk\r\n/);
  assert.match(feed, /\r\nSUMMARY:Vagt: Dag\r\n/);
  assert.match(feed, /\r\nDTSTART;TZID=Europe\/Copenhagen:20261203T080000\r\n/);
  assert.ok(
    feed.includes("DESCRIPTION:Pause 30 min. Kasse\\; lager\\, og\\nmøde"),
    "a note's semicolon, comma and line break are escaped",
  );
  /* The day's task (1 December 2026) joins the type in the title. */
  assert.match(
    calendar.shiftsCalendar([{ ...shift, task: "Kasse" }], 7, new Date(), "Vagt"),
    /\r\nSUMMARY:Vagt: Dag\\, Kasse\r\n/,
  );
  const file = calendar.shiftsCalendar([{ ...shift, type: null }], 7, new Date(), "Vagt");
  assert.doesNotMatch(file, /REFRESH-INTERVAL/, "a file asks for no fetch");
  assert.match(file, /\r\nSUMMARY:Vagt\r\n/);
  /* In the employee's language (19 December 2026): a Persian employee's
     phone calendar said "Pause 30 min." under a Danish title. */
  const persian = calendar.shiftsCalendar(
    [{ ...shift, type: "روز", task: "Kasse", note: null }],
    7,
    new Date(),
    "شیفت در Kestro",
    { lang: "fa" },
  );
  assert.ok(persian.includes("SUMMARY:شیفت در Kestro: روز، Kasse"), "the Persian title and joint");
  assert.ok(persian.includes("DESCRIPTION:استراحت 30 دقیقه"), "the Persian break");

  /* Reminders on a schedule (11 December 2026): what is due for one
     employee at a known moment, on a fixed Monday of 08:00 to 16:00. */
  {
    const mon = "2026-12-14";
    const at = (time) => new Date(`${mon}T${time}:00+01:00`);
    const fixed = { ...contract, schedule: { 1: { start: "08:00", end: "16:00", break: 30 } } };
    const on = { leadMinutes: 60, notIn: true, notOut: true, manager: false };
    const kinds = (now, events = [], leave = false, settings = on) =>
      t.dueReminders(now, fixed, events, leave, settings).map((item) => item.kind);
    assert.deepEqual(kinds(at("06:55")), [], "more than an hour before: nothing yet");
    assert.deepEqual(kinds(at("07:10")), ["shift_soon"], "within the hour before the shift");
    assert.deepEqual(kinds(at("07:10"), [], false, { ...on, leadMinutes: 0 }), [], "off is off");
    assert.deepEqual(kinds(at("08:10")), [], "inside the fifteen minutes after the start");
    assert.deepEqual(kinds(at("08:20")), ["not_in"], "fifteen minutes late and not in");
    assert.deepEqual(kinds(at("08:20"), [], true), [], "approved leave: nothing");
    const clockedIn = ev(1, "in", at("08:05").toISOString());
    assert.deepEqual(kinds(at("08:20"), [clockedIn]), [], "clocked in: nothing");
    assert.deepEqual(
      kinds(at("16:20"), [clockedIn]),
      [],
      "inside the thirty minutes after the end",
    );
    assert.deepEqual(
      t.dueReminders(at("16:40"), fixed, [clockedIn], false, on),
      [{ kind: "not_out", ref: "1", time: "08:05" }],
      "still in, thirty minutes after the end: once per clock-in",
    );
    assert.deepEqual(
      kinds(at("16:40"), [clockedIn, ev(2, "out", at("16:01").toISOString())]),
      [],
      "clocked out: nothing",
    );
    /* A Sunday without a plan: twelve hours after clocking in, not before. */
    const sundayIn = ev(3, "in", "2026-12-13T08:30:00+01:00");
    assert.deepEqual(
      t.dueReminders(new Date("2026-12-13T19:00:00+01:00"), fixed, [sundayIn], false, on),
      [],
    );
    assert.deepEqual(
      t
        .dueReminders(new Date("2026-12-13T21:00:00+01:00"), fixed, [sundayIn], false, on)
        .map((item) => item.kind),
      ["not_out"],
    );

    /* The Danish kinds of the same day (11 December 2026): a course owes no
       hours, like holiday, and is counted as its own kind. */
    const course = [
      {
        id: "k",
        kind: "kursus",
        from_date: mon,
        to_date: mon,
        half_day: false,
        status: "approved",
        note: null,
      },
    ];
    const day = t.summarize(mon, mon, [], course, fixed, at("20:00"));
    assert.equal(day.owedMinutes, 0, "a course owes no hours");
    assert.equal(day.absenceDays.kursus, 1);
    assert.ok(t.ABSENCE_KINDS.includes("barsel") && t.ABSENCE_KINDS.includes("omsorgsdag"));
  }

  assert.equal(t.formatMinutes(-65), "−1:05");
  assert.equal(t.decimalHours(444), "7,40");

  /* Every line of an employee's log is said in words (30 November 2026: the
     panel printed "message:send" and "shift:set" raw, the label table having
     been written for the first few kinds). The actions are read from the
     audit() calls in lib/staff-db.ts: a string, a choice of two, or the two
     made from a kind (the clock's events and the calendar link's three). */
  const { AUDIT_LABEL } = await import(
    new URL("../../lib/staff-audit-labels.ts", import.meta.url).href
  );
  const source = readFileSync(new URL("../../lib/staff-db.ts", import.meta.url), "utf8");
  const actions = new Set();
  for (const call of source.matchAll(/\bawait audit\(\s*[^,()]+,\s*[^,()]+,\s*([^,]+?)\s*[,)]/g)) {
    const arg = call[1].trim();
    if (arg === "`stamp:${kind}`") {
      for (const kind of ["in", "out", "break_start", "break_end"]) actions.add(`stamp:${kind}`);
    } else if (arg === "`calendar:${op}`") {
      for (const op of ["on", "new", "off"]) actions.add(`calendar:${op}`);
    } else {
      const literals = [...arg.matchAll(/"([a-z_-]+(?::[a-z_-]+)?)"/g)].map((match) => match[1]);
      assert.ok(literals.length, `an audit() action this check cannot read: ${arg}`);
      for (const literal of literals) actions.add(literal);
    }
  }
  assert.ok(actions.size > 50, `only ${actions.size} audit actions found`);
  for (const action of actions) {
    assert.ok(AUDIT_LABEL[action], `the log has no words for "${action}"`);
  }
}
