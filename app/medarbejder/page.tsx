import type { Metadata } from "next";
import { cookies, headers } from "next/headers";

import StaffClock, { type StaffView } from "@/components/staff/StaffClock";
import StaffLogin from "@/components/staff/StaffLogin";
import {
  ABSENCE_LABEL,
  EMPLOYMENT_LABEL,
  REPORT_KIND_LABEL,
  REPORT_STATUS_LABEL,
  STATUS_LABEL,
  FLAG_LABEL,
  KIND_LABEL,
  STAFF_COPY,
  STAFF_LANG_COOKIE,
  STAFF_LOCALE,
  longDate,
  shiftTypeName,
  monthName,
  shortDate,
  staffLang,
} from "@/lib/staff-copy";
import { makeT } from "@/lib/panel-i18n";
import { COMMON } from "@/lib/panel-i18n/common";
import { SITE_ORIGIN } from "@/lib/site";
import { staffEmailConfigured } from "@/lib/staff-notify";
import {
  myCalendarFeed,
  myLeaderView,
  staffRememberLang,
  myNews,
  myOpenShifts,
  myPlanExtras,
  myRecord,
  myReports,
} from "@/lib/staff-db";
import { pushPublicKey } from "@/lib/web-push";
import {
  addDays,
  allowedActions,
  buildShifts,
  isMonth,
  isoWeek,
  localDate,
  localTime,
  WEEKDAY_KEYS,
  ABSENCE_KINDS,
  absenceDays,
  absenceOn,
  expectedMinutes,
  formatMinutes,
  holidayBalance,
  holidayName,
  monthDays,
  planFor,
  planMinutes,
  summarize,
  weekStart,
  weekday,
} from "@/lib/staff-time";

export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};
const PENDING_WORD = { da: "afventer", en: "pending", fa: "در انتظار بررسی" } as const;
const HALF_DAY_WORD = { da: " (halv dag)", en: " (half day)", fa: " (نیم‌روز)" } as const;
const AND_WORD = { da: "og", en: "and", fa: "و" } as const;

export const dynamic = "force-dynamic";

/*
 * The employee's clock (28 November 2026).
 *
 * myRecord() is the gate and it is the first thing this page does: it reads
 * the signed cookie, checks the employee is still active and the PIN
 * generation still matches, and returns that employee's own record or
 * nothing. Nothing means the login form. There is no id in the URL to change.
 */
export default async function StaffPage({
  searchParams,
}: {
  searchParams: Promise<{ maaned?: string }>;
}) {
  const record = await myRecord();
  const lang = staffLang((await cookies()).get(STAFF_LANG_COOKIE)?.value);
  if (!record) return <StaffLogin lang={lang} resetByEmail={staffEmailConfigured()} />;
  /* Everything else the screen shows, asked at once (1 December 2026: one
     after the other, each its own wait on the database, the page took
     seconds). Each function opens with the employee's own gate. */
  const [extras, opens, news, feed, ownReports, led] = await Promise.all([
    myPlanExtras(),
    myOpenShifts(),
    myNews(),
    myCalendarFeed(),
    myReports(),
    myLeaderView(),
    /* The language this phone shows, kept for the notices and emails the
       clock sends (11 December 2026). Costs nothing when it is unchanged. */
    staffRememberLang(lang),
  ]);

  const { maaned } = await searchParams;
  const now = new Date();
  const today = localDate(now);
  const thisMonth = today.slice(0, 7);
  const firstMonth = record.me.started_on.slice(0, 7);
  const month = isMonth(maaned) && maaned <= thisMonth && maaned >= firstMonth ? maaned : thisMonth;
  /* The contract as the rules read it, with the shift plan in it. */
  const contract = {
    ...record.me,
    planned: Object.fromEntries(
      record.shifts.map((shift) => [
        shift.date,
        { start: shift.start, end: shift.end, break: shift.break },
      ]),
    ),
  };
  const t = STAFF_COPY[lang];
  const weekdays = {
    da: ["søn", "man", "tir", "ons", "tor", "fre", "lør"],
    en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    fa: ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"],
  }[lang];

  const monday = weekStart(today);
  const week = summarize(monday, addDays(monday, 6), record.events, record.absences, contract, now);
  const days = monthDays(month);
  const monthSummary = summarize(
    days[0],
    days.at(-1) as string,
    record.events,
    record.absences,
    contract,
    now,
  );
  const since = contract.counts_from <= today ? contract.counts_from : today;
  const balance = summarize(
    since,
    today,
    record.events,
    record.absences,
    contract,
    now,
  ).balanceMinutes;
  const todayShifts = buildShifts(record.events, now).filter((shift) => shift.date === today);

  const [y, m] = month.split("-").map(Number);
  const previous = `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, "0")}`;
  const following = `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}`;

  const plan = planFor(today, contract);
  /* A clock-out forgotten in the last two weeks, said on the clock itself:
     in the history it was a flag a month down the page, and the employee
     whose pay it changes never saw it. */
  const missingEndDates = summarize(
    addDays(today, -14),
    addDays(today, -1),
    record.events,
    record.absences,
    contract,
    now,
  )
    .days.filter((day) => day.flags.includes("missing_end"))
    .map((day) => day.date);
  const missingEnd = missingEndDates.map((date) => shortDate(date, lang));
  const dayNames = {
    da: ["Mandag", "Tirsdag", "Onsdag", "Torsdag", "Fredag", "Lørdag", "Søndag"],
    en: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    fa: ["دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه", "یکشنبه"],
  }[lang];

  /* Nine weeks of the plan from this Monday, what each day holds: as far as
     a day can be marked "Kan ikke" or a shift offered, eight weeks ahead. */
  const nowTime = localTime(now);
  const planDays = Array.from({ length: 63 }, (_, index) => addDays(monday, index));
  const notes = new Map(record.shifts.map((shift) => [shift.date, shift.note]));
  const shiftOn = new Map(record.shifts.map((shift) => [shift.date, shift]));
  const absenceAhead = record.absences.filter((item) => item.status !== "rejected");
  /* Swaps, days the employee cannot work, whether the plan changed, and
     who else is on shift: read before the days are built. */
  const typeName = new Map(extras.types.map((type) => [type.id, shiftTypeName(type.name, lang)]));
  const typeColor = new Map(extras.types.map((type) => [type.id, type.color]));
  const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
  /* A list of names in the language: "A, B og C", "A, B and C", "A، B و C".
     In Persian each Latin name is isolated (FSI … PDI): left bare, the names
     and the Persian commas between them ran together as one left-to-right
     block and the list read backwards from the right (19 December 2026). */
  const isolated = (name: string) =>
    lang === "fa" && /[A-Za-z\u00C0-\u024F]/.test(name) ? `\u2068${name}\u2069` : name;
  const inWords = (list: string[]) => {
    const names = list.map(isolated);
    return names.length < 2
      ? (names[0] ?? "")
      : `${names.slice(0, -1).join(lang === "fa" ? "، " : ", ")} ${AND_WORD[lang]} ${names.at(-1)}`;
  };
  /* Public holidays are named in Danish or Norwegian by lib/staff-time.ts;
     English and Persian read them in their own words, from the panel's
     table of the same names (English showed "Juleaften" until 19 December
     2026, while the panel in English said "Christmas Eve"). */
  const holidayIn = (name: string | null) =>
    name && lang !== "da" ? makeT(lang, COMMON)(name) : name;
  const when = (iso: string) => `${shortDate(localDate(iso), lang)} ${localTime(iso)}`;
  const sentAt = new Map(record.shifts.map((shift) => [shift.date, shift.updated_at ?? ""]));
  const together =
    lang === "fa"
      ? { format: (names: string[]) => inWords(names) }
      : new Intl.ListFormat(lang === "da" ? "da" : "en", { type: "conjunction" });
  /* Who else is on, each with their task that day: "Anna J. (Kasse)". */
  const coworkersOn = (date: string) => {
    const names = extras.colleagues.flatMap((person) => {
      const shift = person.shifts.find((item) => item.date === date);
      return shift ? [shift.task ? `${person.label} (${shift.task})` : person.label] : [];
    });
    return names.length ? together.format(names) : null;
  };
  const shiftDay = (date: string) => {
    const dayPlan = planFor(date, contract);
    const absence =
      absenceOn(date, absenceAhead) ??
      absenceAhead.find((item) => item.from_date <= date && item.to_date >= date) ??
      null;
    const planned = shiftOn.get(date);
    return {
      date,
      label: `${weekdays[weekday(date)]} ${shortDate(date, lang)}`,
      weekdayShort: upper(weekdays[weekday(date)]),
      dayNumber: Number(date.slice(8)),
      color: planned?.type_id ? (typeColor.get(planned.type_id) ?? null) : null,
      time: dayPlan ? `${dayPlan.start}–${dayPlan.end}` : null,
      breakMinutes: dayPlan?.break ?? 0,
      minutes: dayPlan ? planMinutes(dayPlan) : expectedMinutes(date, contract),
      note: notes.get(date) ?? null,
      task: planned?.task ?? null,
      source: (contract.planned[date]
        ? "plan"
        : dayPlan
          ? "fixed"
          : expectedMinutes(date, contract) > 0
            ? "norm"
            : "off") as "plan" | "fixed" | "norm" | "off",
      holiday: holidayIn(holidayName(date, contract.country)),
      absence: absence
        ? `${ABSENCE_LABEL[lang][absence.kind]}${absence.status === "requested" ? ` (${PENDING_WORD[lang]})` : ""}`
        : null,
      today: date === today,
      past: date < today,
      /* Sent since the employee last looked: marked until they have. */
      changed: Boolean(
        extras.planChanged &&
        contract.planned[date] &&
        (sentAt.get(date) ?? "") > (extras.planSeenAt ?? ""),
      ),
      coworkers: contract.planned[date] && date >= today ? coworkersOn(date) : null,
      /* The details window of a shift from the plan. */
      detail: (() => {
        const shift = shiftOn.get(date);
        if (!shift) return null;
        return {
          longLabel: upper(longDate(date, lang)),
          time: `${shift.start}–${shift.end}`,
          hours: `${formatMinutes(planMinutes(shift))} ${t.hoursShort}`,
          breakMinutes: shift.break,
          typeName: shift.type_id ? (typeName.get(shift.type_id) ?? null) : null,
          task: shift.task,
          note: shift.note,
          department: extras.department,
          sentAt: shift.updated_at ? when(shift.updated_at) : null,
          coworkers: coworkersOn(date),
        };
      })(),
    };
  };
  const shiftWeeks = Array.from({ length: 9 }, (_, index) => index).map((index) => ({
    number: isoWeek(planDays[index * 7]),
    range: new Intl.DateTimeFormat(STAFF_LOCALE[lang], {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).formatRange(
      new Date(`${planDays[index * 7]}T12:00:00Z`),
      new Date(`${planDays[index * 7 + 6]}T12:00:00Z`),
    ),
    days: planDays.slice(index * 7, index * 7 + 7).map(shiftDay),
  }));
  const next = planDays
    .filter((date) => date >= today)
    .map(shiftDay)
    .find(
      (day) =>
        day.time && !day.absence && (day.date > today || (day.time.split("–")[1] ?? "") > nowTime),
    );
  const nextShift = next
    ? {
        when:
          next.date === today
            ? t.todayWord
            : next.date === addDays(today, 1)
              ? t.tomorrowWord
              : longDate(next.date, lang),
        date: longDate(next.date, lang),
        time: next.time as string,
        breakMinutes: next.breakMinutes,
        note: next.note,
        typeName: next.detail?.typeName ?? null,
        department: next.detail ? extras.department : null,
        task: next.task,
      }
    : null;
  const holiday = holidayBalance(contract, record.absences, today, record.me.holiday_adjustment);
  const sickToday = record.absences.some(
    (item) =>
      item.status === "approved" &&
      (item.kind === "syg" || item.kind === "barn_syg") &&
      item.from_date <= today &&
      item.to_date >= today,
  );

  /* Pay: the manager's hourly rate times the hours recorded, before tax. */
  const rate = record.me.hourly_rate_ore;
  const pay = rate
    ? {
        rateOre: rate,
        todayOre: Math.round(
          (todayShifts.reduce((sum, shift) => sum + shift.workedMinutes, 0) / 60) * rate,
        ),
        monthLabel: monthName(month, lang),
        monthMinutes: monthSummary.workedMinutes,
        monthOre: Math.round((monthSummary.workedMinutes / 60) * rate),
      }
    : null;

  const shiftText = (date: string, start: string | null, end: string | null) =>
    `${weekdays[weekday(date)]} ${shortDate(date, lang)} ${start}–${end}`;
  const planTools = {
    changed: extras.planChanged
      ? `${shortDate(localDate(extras.planChanged), lang)} ${localTime(extras.planChanged)}`
      : null,
    unavailable: extras.unavailable,
    unavailableAhead: extras.unavailableAhead,
    availability: {
      days: extras.unavailable.map((item) => ({
        date: item.date,
        text: `${weekdays[weekday(item.date)]} ${shortDate(item.date, lang)}${t.comma}${
          item.start ? `${item.start}–${item.end}` : t.wholeDayLower
        }`,
      })),
      rules: extras.availabilityRules.map((rule) => ({
        id: rule.id,
        weekday: rule.weekday,
        weeks: rule.weeks,
        start: rule.start,
        end: rule.end,
        text: [
          rule.weeks === "all"
            ? t.availEvery.replace("{day}", t.weekdayNames[rule.weekday - 1])
            : t.availInWeeks[rule.weeks].replace("{days}", t.weekdayPlural[rule.weekday - 1]),
          rule.start ? `${rule.start}–${rule.end}` : t.wholeDayLower,
          rule.from > today
            ? t.availFromPhrase.replace("{date}", shortDate(rule.from, lang))
            : null,
          rule.until ? t.availUntilPhrase.replace("{date}", shortDate(rule.until, lang)) : null,
        ]
          .filter(Boolean)
          .join(lang === "fa" ? "، " : ", "),
        note: rule.note,
      })),
      weekNumber: isoWeek(today),
      even: isoWeek(today) % 2 === 0,
      today,
      tomorrow: addDays(today, 1),
    },
    until: addDays(today, 56),
    nowTime,
    offers: extras.swaps
      .filter((swap) => swap.to_staff === record.me.id && swap.status === "offered")
      .map((swap) => ({
        id: swap.id,
        name: swap.from_name,
        shift: shiftText(swap.from_date, swap.from_start, swap.from_end),
        back: swap.to_date ? shiftText(swap.to_date, swap.to_start, swap.to_end) : null,
        note: swap.note,
      })),
    mine: extras.swaps
      .filter(
        (swap) =>
          swap.from_staff === record.me.id ||
          (swap.to_staff === record.me.id && swap.status !== "offered"),
      )
      .map((swap) => {
        const mineFirst = swap.from_staff === record.me.id;
        return {
          id: swap.id,
          offeredByMe: mineFirst,
          name: mineFirst ? swap.to_name : swap.from_name,
          shift: shiftText(swap.from_date, swap.from_start, swap.from_end),
          back: swap.to_date ? shiftText(swap.to_date, swap.to_start, swap.to_end) : null,
          status: swap.status,
        };
      }),
    colleagues: extras.colleagues.map((person) => ({
      id: person.id,
      label: person.label,
      shifts: person.shifts
        .filter((shift) => shift.date > today)
        .map((shift) => ({
          date: shift.date,
          text: shiftText(shift.date, shift.start, shift.end),
        })),
    })),
    myShiftDates: record.shifts.filter((shift) => shift.date > today).map((shift) => shift.date),
    releases: opens.released.map((item) => ({
      id: item.id,
      date: item.date,
      status: item.status,
      requester: item.requester_name,
    })),
    openOffers: extras.swaps
      .filter(
        (swap) =>
          swap.from_staff === record.me.id &&
          (swap.status === "offered" || swap.status === "accepted"),
      )
      .map((swap) => swap.from_date),
  };

  /* The open shifts, the department's week and the company news. */
  const shiftLabel = (date: string) => upper(`${weekdays[weekday(date)]} ${shortDate(date, lang)}`);
  const openShifts = {
    available: opens.available.map((item) => ({
      id: item.id,
      label: shiftLabel(item.date),
      weekdayShort: upper(weekdays[weekday(item.date)]),
      dayNumber: Number(item.date.slice(8)),
      week: isoWeek(item.date),
      color: item.type_id ? (typeColor.get(item.type_id) ?? null) : null,
      hours: formatMinutes(planMinutes(item)),
      time: `${item.start}–${item.end}`,
      typeName: item.type_id ? (typeName.get(item.type_id) ?? null) : null,
      task: item.task,
      note: item.note,
      owner: item.owner_name,
      asked: item.status === "requested",
    })),
    released: opens.released.map((item) => ({
      id: item.id,
      label: shiftLabel(item.date),
      time: `${item.start}–${item.end}`,
      status: item.status,
      requester: item.requester_name,
    })),
  };
  const teammates = extras.colleagues.filter(
    (person) => !record.me.department_id || person.department_id === record.me.department_id,
  );
  const team = {
    title: extras.department,
    weeks: shiftWeeks.map((week) => ({
      number: week.number,
      days: week.days.map((day) => ({
        date: day.date,
        label: upper(day.label),
        today: day.today,
        people: [
          ...teammates.flatMap((person) =>
            person.shifts
              .filter((shift) => shift.date === day.date)
              .map((shift) => ({
                name: person.label,
                time: `${shift.start}–${shift.end}`,
                task: shift.task,
                me: false,
                leader: person.leader,
              })),
          ),
          ...(shiftOn.get(day.date)
            ? [
                {
                  name: record.me.name,
                  time: `${shiftOn.get(day.date)?.start}–${shiftOn.get(day.date)?.end}`,
                  task: shiftOn.get(day.date)?.task ?? null,
                  me: true,
                  leader: extras.iLead,
                },
              ]
            : []),
        ].sort((a, b) => a.time.localeCompare(b.time)),
      })),
    })),
  };

  /* Today's team (1 December 2026, the owner: an employee sees who works
     with them today, and what each of them does): the employee's own shift
     and task first, then everyone on the plan today, their department
     before the rest, by the time they come. */
  const ownToday = shiftOn.get(today);
  const todayTeam = {
    mine: ownToday ? { time: `${ownToday.start}–${ownToday.end}`, task: ownToday.task } : null,
    crew: extras.colleagues
      .flatMap((person) => {
        const shift = person.shifts.find((item) => item.date === today);
        if (!shift) return [];
        return [
          {
            id: person.id,
            name: person.label,
            time: `${shift.start}–${shift.end}`,
            start: shift.start,
            task: shift.task,
            phone: person.phone,
            own:
              Boolean(record.me.department_id) && person.department_id === record.me.department_id,
            leader: person.leader,
            state: (nowTime < shift.start ? "later" : nowTime < shift.end ? "now" : "done") as
              "now" | "later" | "done",
          },
        ];
      })
      .sort((a, b) => Number(b.own) - Number(a.own) || a.start.localeCompare(b.start))
      .map(({ start: _start, ...person }) => {
        void _start;
        return person;
      }),
  };

  /* The calendar link: the live site's own address on the live site, the
     address the page was asked on anywhere else (a preview, the
     verification run). */
  const asked = await headers();
  const host = asked.get("host") ?? "";
  const proto =
    asked.get("x-forwarded-proto")?.split(",")[0].trim() ||
    (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ? "http" : "https");
  const origin =
    process.env.VERCEL_ENV === "production" || !/^[a-z0-9.-]+(:\d+)?$/i.test(host)
      ? SITE_ORIGIN
      : `${proto === "http" ? "http" : "https"}://${host}`;
  const feedUrl = feed.token ? `${origin}/api/medarbejder/kalender/${feed.token}.ics` : null;
  const webcal = feedUrl ? feedUrl.replace(/^https?:/, "webcal:") : null;

  /* The colleagues screen: every colleague, their department, whether they
     are on shift now, later today or when next, and their phone number
     unless they hide it (the owner, 1 December 2026: colleagues must be able
     to reach each other). Never an email. */
  const nowAt = localTime(new Date());
  const departmentName = new Map(extras.departments.map((item) => [item.id, item.name]));
  const colleagues = extras.colleagues.map((person) => {
    const todays = person.shifts.find((shift) => shift.date === today);
    const next = person.shifts.find((shift) => shift.date > today);
    const status =
      todays && todays.start <= nowAt && nowAt < todays.end
        ? { kind: "now" as const, text: `${t.colleagueNow} ${todays.start}–${todays.end}` }
        : todays && nowAt < todays.start
          ? { kind: "today" as const, text: `${t.colleagueToday} ${todays.start}–${todays.end}` }
          : next
            ? {
                kind: "next" as const,
                text: `${t.colleagueNext} ${shortDate(next.date, lang)}${t.comma}${next.start}–${next.end}`,
              }
            : { kind: "none" as const, text: t.colleagueNone };
    return {
      id: person.id,
      name: person.label,
      department: person.department_id ? (departmentName.get(person.department_id) ?? null) : null,
      own: Boolean(record.me.department_id) && person.department_id === record.me.department_id,
      status,
      phone: person.phone,
      leader: person.leader,
    };
  });

  /* Shortages and faults: the employee's own, with where each stands. */
  const stamp = (value: string) => `${shortDate(localDate(value), lang)} ${localTime(value)}`;
  const reportItem = (item: Awaited<ReturnType<typeof myReports>>[number]) => ({
    id: item.id,
    kind: item.kind,
    kindLabel: REPORT_KIND_LABEL[lang][item.kind],
    body: item.body,
    status: item.status,
    statusLabel: REPORT_STATUS_LABEL[lang][item.status],
    reply: item.reply,
    when: stamp(item.created_at),
  });
  const reports = ownReports.map(reportItem);

  /* A department's leader: the team today, what waits, the reports. */

  const leader = led
    ? (() => {
        const departmentOf = new Map(led.departments.map((item) => [item.id, item.name]));
        const several = led.departments.length > 1;
        const open = led.reports.filter((item) => item.status !== "done");
        const waiting = [
          ...led.absences.map((item) => ({
            kind: "absence" as const,
            id: item.id,
            name: item.name,
            title: `${t.leaderLeave}: ${ABSENCE_LABEL[lang][item.kind]}`,
            detail: `${
              item.from_date === item.to_date
                ? shortDate(item.from_date, lang)
                : `${shortDate(item.from_date, lang)} – ${shortDate(item.to_date, lang)}`
            }${item.half_day ? HALF_DAY_WORD[lang] : ""}`,
            note: item.note,
          })),
          ...led.requests.map((item) => ({
            kind: "request" as const,
            id: item.id,
            name: item.name,
            title: `${t.leaderCorrection}: ${KIND_LABEL[lang][item.event_kind]} ${item.time}`,
            detail: shortDate(item.date, lang),
            note: item.reason,
          })),
          /* A colleague asks for a released or open shift; with the plan
             right the leader answers it (13 December 2026). */
          ...led.openShifts.map((item) => ({
            kind: "open" as const,
            id: item.id,
            name: item.requester_name ?? "",
            title: `${t.leaderOpenShift}: ${shiftLabel(item.date)} ${item.start}–${item.end}`,
            detail: item.owner_name ? t.openFrom.replace("{name}", item.owner_name) : t.openFree,
            note: item.note,
          })),
        ];
        const nameOf = new Map(led.team.map((person) => [person.id, person.name]));
        return {
          departments: inWords(led.departments.map((item) => item.name)),
          departmentList: led.departments,
          rights: led.rights,
          hours: led.hours
            ? led.hours.map((row) => ({ ...row, name: nameOf.get(row.id) ?? "" }))
            : null,
          news: led.news
            ? led.news.map((item) => ({
                id: item.id,
                title: item.title,
                when: when(item.created_at),
              }))
            : null,
          team: led.team.map((person) => {
            const plan = person.planned ? `${person.planned.start}–${person.planned.end}` : null;
            const status = person.off
              ? { kind: "off" as const, text: t.leaderOff }
              : person.state.state === "in" && person.state.since
                ? { kind: "in" as const, text: `${t.leaderIn} ${localTime(person.state.since)}` }
                : person.state.state === "break" && person.state.since
                  ? {
                      kind: "break" as const,
                      text: `${t.leaderBreak} ${localTime(person.state.since)}`,
                    }
                  : plan && !person.clockedToday && person.planned!.start <= nowAt
                    ? { kind: "missing" as const, text: `${t.leaderMissing} ${plan}` }
                    : plan && !person.clockedToday
                      ? { kind: "later" as const, text: `${t.leaderLater} ${plan}` }
                      : plan
                        ? { kind: "out" as const, text: t.leaderOut }
                        : { kind: "none" as const, text: t.leaderNoShift };
            const department =
              several && person.department_id
                ? (departmentOf.get(person.department_id) ?? null)
                : null;
            return {
              id: person.id,
              name: person.name,
              department,
              phone: person.phone,
              task: person.task,
              status: department ? { ...status, text: `${status.text}${t.comma}${department}` } : status,
            };
          }),
          waiting,
          reports: open.map((item) => ({
            ...reportItem(item),
            name: item.name,
            department: several ? item.department : null,
          })),
          closed: led.reports
            .filter((item) => item.status === "done")
            .map((item) => ({ ...reportItem(item), name: item.name, department: item.department })),
          count: waiting.length + open.filter((item) => item.status === "new").length,
        };
      })()
    : null;

  /* The year's absence by kind, approved, on days the employee would work. */
  const year = today.slice(0, 4);
  const yearDays = absenceDays(contract, record.absences, `${year}-01-01`, `${year}-12-31`);
  const absenceYear = {
    year,
    rows: ABSENCE_KINDS.filter((kind) => yearDays[kind]).map((kind) => ({
      kind,
      label: ABSENCE_LABEL[lang][kind],
      days: yearDays[kind] as number,
    })),
    waiting: record.absences.filter((item) => item.status === "requested").length,
  };

  const view: StaffView = {
    lang,
    todayTeam,
    colleagues,
    reports,
    leader,
    absenceYear,
    pushKey: pushPublicKey(),
    calendarFeed: {
      on: feed.on,
      lapsed: feed.lapsed,
      url: feedUrl,
      apple: webcal,
      google: webcal
        ? `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`
        : null,
      read: feed.readAt ? when(feed.readAt) : null,
    },
    department: extras.department,
    planTools,
    openShifts,
    team,
    news: news.items.map((item, index) => ({
      id: item.id,
      title: item.title,
      body: item.body,
      when: when(item.created_at),
      fresh: index < news.unread,
      author: item.author,
    })),
    newsUnread: news.unread,
    pay,
    nextShift,
    shiftWeeks,
    holiday: holiday
      ? {
          from: shortDate(holiday.start, lang),
          to: shortDate(holiday.end, lang),
          earned: holiday.earned,
          used: holiday.used,
          adjustment: holiday.adjustment,
          left: holiday.left,
        }
      : null,
    sickToday,
    today,
    requests: record.requests.map((item) => ({
      id: item.id,
      what: KIND_LABEL[lang][item.event_kind],
      when: `${weekdays[weekday(item.date)]} ${shortDate(item.date, lang)} ${item.time}`,
      reason: item.reason,
      status: item.status,
      decisionNote: item.decision_note,
    })),
    messages: record.messages.map((item) => ({
      id: item.id,
      sender: item.sender,
      body: item.body,
      when:
        localDate(item.at) === today
          ? localTime(item.at)
          : `${shortDate(localDate(item.at), lang)} ${localTime(item.at)}`,
    })),
    unread: record.messages.filter((item) => item.sender === "admin" && !item.read_at).length,
    plannedToday: plan ? `${plan.start}–${plan.end}` : null,
    workingHours: {
      kind: contract.employment === "timeloen" ? "hourly" : contract.schedule ? "fixed" : "spread",
      weeklyMinutes: contract.weekly_minutes,
      days: WEEKDAY_KEYS.map((key, index) => {
        const day = contract.schedule?.[key];
        return {
          name: dayNames[index],
          time: day ? `${day.start}–${day.end}` : null,
          minutes: day ? planMinutes(day) : 0,
        };
      }),
    },
    name: record.me.name,
    number: record.me.number,
    username: record.me.username,
    /* What the panel holds about the employee, as they can read it under
       Mig; the manager sets it, so a mistake is put right by writing. */
    profile: {
      title: record.me.title,
      employment: EMPLOYMENT_LABEL[lang][record.me.employment],
      started: new Intl.DateTimeFormat(STAFF_LOCALE[lang], {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(`${record.me.started_on}T00:00:00Z`)),
      email: record.me.email,
      phone: record.me.phone,
      phoneShared: !record.me.phone_hidden,
      emergency:
        [
          record.me.emergency_name,
          /* Isolated left to right (LRI … PDI): in a Persian line the groups
             of a phone number were drawn in reverse order. */
          record.me.emergency_phone && lang === "fa"
            ? `\u2066${record.me.emergency_phone}\u2069`
            : record.me.emergency_phone,
        ]
          .filter(Boolean)
          .join(t.comma) || null,
    },
    missingEnd,
    missingEndDates,
    serverNow: now.toISOString(),
    todayLabel: longDate(today, lang),
    state: record.state.state,
    sinceTime: record.state.since ? localTime(record.state.since) : null,
    allowed: allowedActions(record.state.state),
    todayWorked: todayShifts.reduce((sum, shift) => sum + shift.workedMinutes, 0),
    todayBreak: todayShifts.reduce((sum, shift) => sum + shift.breakMinutes, 0),
    todayEvents: record.events
      .filter((event) => localDate(event.at) === today)
      .map((event) => ({
        id: event.id,
        kind: event.kind,
        time: localTime(event.at),
        source: event.source,
        note: event.note,
        voided: Boolean(event.voided_at),
        voidedReason: event.voided_reason,
      })),
    week: {
      number: isoWeek(today),
      worked: week.workedMinutes,
      owed: week.owedMinutes,
      balance: week.balanceMinutes,
      days: week.days.map((day) => ({
        date: day.date,
        weekday: weekdays[weekday(day.date)],
        dateLabel: shortDate(day.date, lang),
        worked: day.workedMinutes,
        owed: day.owedMinutes,
        absence: day.absence ? ABSENCE_LABEL[lang][day.absence.kind] : null,
        holiday: holidayIn(day.holiday),
        today: day.date === today,
      })),
    },
    balance,
    /* The timesheets, newest first, as a staff app lists its pay slips:
       this month back to the month the employee started, twelve at most. */
    statements: Array.from({ length: 12 }, (_, index) => {
      const [y, m] = today.split("-").map(Number);
      return new Date(Date.UTC(y, m - 1 - index, 1)).toISOString().slice(0, 7);
    })
      .filter((key) => key >= firstMonth)
      .map((key) => {
        const first = record.me.started_on > `${key}-01` ? record.me.started_on : `${key}-01`;
        const last = monthDays(key).at(-1) as string;
        return {
          month: key,
          label: upper(monthName(key, lang)),
          range: `${shortDate(first, lang)} – ${shortDate(last < today ? last : today, lang)}`,
        };
      }),
    leaveCalendar: Array.from({ length: 7 }, (_, index) => {
      const [y, m] = today.split("-").map(Number);
      const key = new Date(Date.UTC(y, m - 1 + index, 1)).toISOString().slice(0, 7);
      return {
        key,
        label: upper(monthName(key, lang)),
        days: monthDays(key).map((date) => {
          const absence =
            record.absences.find(
              (item) =>
                item.status !== "rejected" && item.from_date <= date && item.to_date >= date,
            ) ?? null;
          const holidayText = holidayIn(holidayName(date, contract.country));
          const shift = shiftOn.get(date);
          return {
            date,
            absence:
              absence && absence.status !== "rejected"
                ? { kind: absence.kind, status: absence.status }
                : null,
            holiday: holidayText,
            shift: shift ? `${shift.start}–${shift.end}` : null,
            label: [
              longDate(date, lang),
              absence
                ? `${ABSENCE_LABEL[lang][absence.kind]}${t.comma}${STATUS_LABEL[lang][absence.status].toLowerCase()}`
                : null,
              holidayText,
              shift ? `${t.calShift.toLowerCase()} ${shift.start}–${shift.end}` : null,
            ]
              .filter(Boolean)
              .join(lang === "fa" ? "، " : ", "),
          };
        }),
      };
    }),
    absences: record.absences.slice(0, 20).map((item) => ({
      id: item.id,
      kind: item.kind,
      label: ABSENCE_LABEL[lang][item.kind],
      range:
        item.from_date === item.to_date
          ? shortDate(item.from_date, lang)
          : `${shortDate(item.from_date, lang)} – ${shortDate(item.to_date, lang)}`,
      halfDay: item.half_day,
      status: item.status,
      note: item.note,
      decisionNote: item.decision_note,
    })),
    month: {
      key: month,
      label: monthName(month, lang),
      locked: record.lockedMonths.includes(month),
      previous: previous >= firstMonth ? previous : null,
      next: following <= thisMonth ? following : null,
      worked: monthSummary.workedMinutes,
      owed: monthSummary.owedMinutes,
      balance: monthSummary.balanceMinutes,
      rows: monthSummary.days
        /* Days that owed nothing and held nothing (an ordinary weekend) are
           left out: on a phone they were half the table. A day with any
           entry stays, even one a manager voided: the employee sees every
           correction, and why. */
        .filter(
          (day) =>
            day.date <= today &&
            (day.shifts.length ||
              day.owedMinutes ||
              day.absence ||
              day.holiday ||
              day.flags.length ||
              record.events.some((event) => localDate(event.at) === day.date)),
        )
        .reverse()
        .map((day) => {
          const touched = record.events.filter(
            (event) =>
              localDate(event.at) === day.date && (event.source === "admin" || event.voided_at),
          );
          return {
            date: day.date,
            label: `${weekdays[weekday(day.date)]} ${shortDate(day.date, lang)}`,
            weekdayShort: upper(weekdays[weekday(day.date)]),
            dayNumber: Number(day.date.slice(8)),
            holiday: holidayIn(day.holiday),
            absence: day.absence ? ABSENCE_LABEL[lang][day.absence.kind] : null,
            in: day.shifts[0] ? localTime(day.shifts[0].start) : null,
            /* A shift still running reads "03:26–nu", not "03:26–?". */
            out: day.shifts.at(-1)?.end
              ? localTime(day.shifts.at(-1)?.end as string)
              : day.shifts.at(-1)?.running
                ? { da: "nu", en: "now", fa: "اکنون" }[lang]
                : null,
            breakMinutes: day.breakMinutes,
            worked: day.workedMinutes,
            owed: day.owedMinutes,
            balance: day.balanceMinutes,
            flags: day.flags.map((flag) => FLAG_LABEL[lang][flag]),
            /* What the plan said, beside what was stamped, and the stamp a
               correction most likely asks for: the missing clock-out, or a
               planned day with no clock-in at all. */
            planned: (() => {
              const dayPlan = planFor(day.date, contract);
              return dayPlan ? `${dayPlan.start}–${dayPlan.end}` : null;
            })(),
            fix: day.flags.includes("missing_end")
              ? ("out" as const)
              : !day.shifts.length &&
                  day.date < today &&
                  planFor(day.date, contract) &&
                  !day.absence
                ? ("in" as const)
                : null,
            corrections: touched.map((event) => ({
              time: localTime(event.at),
              kind: event.kind,
              voided: Boolean(event.voided_at),
              reason: event.voided_at ? event.voided_reason : event.note,
            })),
          };
        }),
    },
  };

  return <StaffClock view={view} />;
}
