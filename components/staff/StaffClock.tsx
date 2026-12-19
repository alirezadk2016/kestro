"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import InstallApp from "@/components/InstallApp";
import Logo from "@/components/Logo";
import {
  ABSENCE_LABEL,
  ACTION_LABEL,
  KIND_LABEL,
  REASON_OTHER,
  REASON_TEXT,
  kroner,
  minutesInWords,
  SOURCE_LABEL,
  STAFF_COPY,
  STAFF_LOCALE,
  STATUS_LABEL,
  shortDate,
  type StaffLang,
} from "@/lib/staff-copy";
import {
  ABSENCE_KINDS,
  formatMinutes,
  isoWeek,
  type Deviation,
  type EventKind,
  type ReasonCode,
} from "@/lib/staff-time";
import LanguageSwitch from "./LanguageSwitch";
import LeaveCalendar, { type CalendarMonth } from "./LeaveCalendar";
import CalendarSync, { type CalendarFeedView } from "./CalendarSync";
import PushSwitch, { dropPush } from "./PushSwitch";
import {
  CallLink,
  LeaderPanel,
  PhoneShare,
  ReportsView,
  TodayTeam,
  type LeaderData,
  type ReportItem,
  type TodayTeamData,
} from "./TeamTools";
import {
  CARD,
  DateBadge,
  EmptyState,
  Icon,
  Initials,
  Section,
  StripeCard,
  WeekHeading,
} from "./look";
import {
  DayActions,
  NewsView,
  OpenShiftsView,
  PlanNotices,
  AvailabilityView,
  TeamPlanView,
  type OpenView,
  type ShiftDetail,
  type TeamWeek,
} from "./PlanTools";
import {
  field,
  fieldLabel,
  post,
  primaryButton,
  quietButton,
  secondaryButton,
  smallButton,
} from "./ui";
import LeaderCrown from "@/components/admin/LeaderCrown";

export type ShiftDay = {
  date: string;
  label: string;
  /** "Man" and 30: the date column beside the card. */
  weekdayShort: string;
  dayNumber: number;
  /** The shift type's colour, for the card's stripe. */
  color: string | null;
  time: string | null;
  breakMinutes: number;
  minutes: number;
  note: string | null;
  /** What the employee does that day, from the plan: "Kasse". */
  task: string | null;
  source: "plan" | "fixed" | "norm" | "off";
  holiday: string | null;
  absence: string | null;
  today: boolean;
  past: boolean;
  /** Sent since the employee last looked at the plan. */
  changed: boolean;
  /** Colleagues on shift the same day, as a sentence. */
  coworkers: string | null;
  /** What the details window shows, for a shift from the plan. */
  detail: ShiftDetail | null;
};

export type SwapStatus =
  "offered" | "accepted" | "approved" | "rejected" | "declined" | "cancelled" | "expired";

export type PlanTools = {
  /** When the plan changed, if the employee has not looked since. */
  changed: string | null;
  /** Days ahead the employee marked: the whole day, or a time of it. */
  unavailable: { date: string; start: string | null; end: string | null }[];
  /** Every time ahead the marked days and the fixed times cover. */
  unavailableAhead: {
    date: string;
    start: string | null;
    end: string | null;
    repeating: boolean;
  }[];
  /** The "When you can't work" section, as a person reads it. */
  availability: {
    days: { date: string; text: string }[];
    rules: {
      id: string;
      text: string;
      note: string | null;
      /** For the week grid: 1 Monday … 7 Sunday, which weeks, and the time if not all day. */
      weekday: number;
      weeks: "all" | "even" | "odd";
      start: string | null;
      end: string | null;
    }[];
    weekNumber: number;
    even: boolean;
    today: string;
    tomorrow: string;
  };
  /** The last day a day can be marked or a shift offered. */
  until: string;
  /** The time the page was made ("14:05"): today's shift can be released before it starts. */
  nowTime: string;
  /** Colleagues' offers waiting for this employee's answer. */
  offers: { id: string; name: string; shift: string; back: string | null; note: string | null }[];
  /** Swaps this employee offered, and answered ones offered to them. */
  mine: {
    id: string;
    offeredByMe: boolean;
    name: string;
    shift: string;
    back: string | null;
    status: SwapStatus;
  }[];
  colleagues: { id: string; label: string; shifts: { date: string; text: string }[] }[];
  /** Dates of this employee's shifts already on offer. */
  openOffers: string[];
  /** Days ahead this employee already works: no colleague's shift on them is offered back. */
  myShiftDates: string[];
  /** Shifts this employee released to everyone, with where each stands. */
  releases: {
    id: string;
    date: string;
    status: "open" | "requested" | "filled" | "cancelled" | "expired";
    requester: string | null;
  }[];
};

export type StaffView = {
  /** The key a phone subscribes to notices with; null when notices are not set up. */
  pushKey: string | null;
  /** The employee's own shift today, and who else works today with their task. */
  todayTeam: TodayTeamData;
  /** Every colleague, their department and when they are on shift. */
  colleagues: {
    id: string;
    name: string;
    department: string | null;
    own: boolean;
    status: { kind: "now" | "today" | "next" | "none"; text: string };
    /** Null when there is none, or its owner hides it from colleagues. */
    phone: string | null;
    /** Leads a department: a crown beside the name. */
    leader: boolean;
  }[];
  /** The employee's reports of shortages and faults, newest first. */
  reports: ReportItem[];
  /** The departments this employee leads, with today and what waits; null for most. */
  leader: LeaderData | null;
  /** The year's approved absence by kind, and what still waits. */
  absenceYear: {
    year: string;
    rows: { kind: string; label: string; days: number }[];
    waiting: number;
  };
  /** The calendar link that keeps the phone's calendar in step with the plan. */
  calendarFeed: CalendarFeedView;
  /** The employee's department, for the profile; none if they have none. */
  department: string | null;
  lang: StaffLang;
  planTools: PlanTools;
  openShifts: OpenView;
  team: { title: string | null; weeks: TeamWeek[] };
  news: {
    id: string;
    title: string;
    body: string;
    when: string;
    fresh: boolean;
    /** A leader's name on their notice; null for the panel's. */
    author: string | null;
  }[];
  newsUnread: number;
  /** The employee's own pay, if the manager has set an hourly rate. */
  pay: {
    rateOre: number;
    todayOre: number;
    monthLabel: string;
    monthMinutes: number;
    monthOre: number;
  } | null;
  nextShift: {
    when: string;
    date: string;
    time: string;
    breakMinutes: number;
    note: string | null;
    typeName: string | null;
    department: string | null;
    task: string | null;
  } | null;
  shiftWeeks: { number: number; range: string; days: ShiftDay[] }[];
  /** The timesheets to download, newest first. */
  statements: { month: string; label: string; range: string }[];
  holiday: {
    from: string;
    to: string;
    earned: number;
    used: number;
    adjustment: number;
    left: number;
  } | null;
  sickToday: boolean;
  /** Today in Copenhagen, from the server. */
  today: string;
  requests: {
    id: string;
    what: string;
    when: string;
    reason: string;
    status: "requested" | "approved" | "rejected";
    decisionNote: string | null;
  }[];
  messages: { id: number; sender: "staff" | "admin"; body: string; when: string }[];
  unread: number;
  plannedToday: string | null;
  workingHours: {
    kind: "fixed" | "spread" | "hourly";
    weeklyMinutes: number;
    days: { name: string; time: string | null; minutes: number }[];
  };
  name: string;
  number: number;
  username: string | null;
  profile: {
    title: string | null;
    employment: string;
    started: string;
    email: string | null;
    phone: string | null;
    /** Whether colleagues see the number (the default). */
    phoneShared: boolean;
    /** Whom the workplace calls if something happens: "Name, 12 34 56 78". */
    emergency: string | null;
  };
  /** Days in the last two weeks with no clock-out, as the employee reads them. */
  missingEnd: string[];
  /** The same days as dates: the newest is the one "Ret" fills in. */
  missingEndDates: string[];
  serverNow: string;
  todayLabel: string;
  state: "out" | "in" | "break";
  sinceTime: string | null;
  allowed: EventKind[];
  todayWorked: number;
  todayBreak: number;
  todayEvents: {
    id: number;
    kind: EventKind;
    time: string;
    source: "phone" | "terminal" | "admin";
    note: string | null;
    voided: boolean;
    voidedReason: string | null;
  }[];
  week: {
    number: number;
    worked: number;
    owed: number;
    balance: number;
    days: {
      date: string;
      weekday: string;
      dateLabel: string;
      worked: number;
      owed: number;
      absence: string | null;
      holiday: string | null;
      today: boolean;
    }[];
  };
  balance: number;
  /** The leave calendar: this month and six ahead. */
  leaveCalendar: CalendarMonth[];
  absences: {
    id: string;
    kind: string;
    label: string;
    range: string;
    halfDay: boolean;
    status: "requested" | "approved" | "rejected";
    note: string | null;
    decisionNote: string | null;
  }[];
  month: {
    key: string;
    label: string;
    /** Approved for payroll: nothing in it can be asked to change. */
    locked: boolean;
    previous: string | null;
    next: string | null;
    worked: number;
    owed: number;
    balance: number;
    rows: {
      date: string;
      label: string;
      weekdayShort: string;
      dayNumber: number;
      holiday: string | null;
      absence: string | null;
      in: string | null;
      out: string | null;
      breakMinutes: number;
      worked: number;
      owed: number;
      balance: number;
      flags: string[];
      /** The planned time, "08:00–16:00", and the stamp a correction most likely asks for. */
      planned: string | null;
      fix: "in" | "out" | null;
      corrections: { time: string; kind: EventKind; voided: boolean; reason: string | null }[];
    }[];
  };
};

const clockFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Copenhagen",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/*
 * Four tabs, as a staff app on a phone has them (29 November 2026). The
 * screen was one page of nine sections, three and a half screens long on an
 * iPhone: the clock, then the week, the balance with a paragraph, the working
 * hours, the whole absence form, the whole PIN form, the privacy text and a
 * table wider than the phone. An employee who came to clock out scrolled
 * past all of it to find anything else. Now the clock is the first tab and
 * nothing else is on it but today; the rest is one tap away, in a bar where
 * the thumb is.
 */
type Tab =
  | "stempl"
  | "vagter"
  | "timer"
  | "anmod"
  | "beskeder"
  | "mig"
  | "hjaelp"
  | "kolleger"
  | "mangler"
  | "leder";
/* The bar holds four, with the round menu button in the middle (null); Timer
   and Mig are in the menu, and Mig behind the person in the header too. */
const BAR = ["stempl", "vagter", null, "anmod", "beskeder"] as const;
type BarTab = Exclude<(typeof BAR)[number], null>;

/* Addresses from before the tabs still land on the right one. */
const HASH_TAB: Record<string, Tab> = {
  stempl: "stempl",
  vagter: "vagter",
  timer: "timer",
  anmod: "anmod",
  beskeder: "beskeder",
  mig: "mig",
  hjaelp: "hjaelp",
  kolleger: "kolleger",
  mangler: "mangler",
  leder: "leder",
  fravaer: "anmod",
  history: "timer",
  "history-title": "timer",
  balance: "timer",
  week: "timer",
  ferie: "timer",
  absence: "anmod",
  "absence-title": "anmod",
  hours: "vagter",
  pin: "mig",
};

function TabIcon({ tab }: { tab: Tab }) {
  const props = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    className: "h-6 w-6 flex-none",
  };
  if (tab === "stempl")
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="8.25" />
        <path d="M12 7.5V12l3 2" />
      </svg>
    );
  if (tab === "timer")
    return (
      <svg {...props}>
        <path d="M4.5 19.5h15" />
        <path d="M7.5 16.5v-4.5M12 16.5V7.5M16.5 16.5v-7" />
      </svg>
    );
  if (tab === "vagter")
    return (
      <svg {...props}>
        <rect x="4" y="5.5" width="16" height="14" rx="2" />
        <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4M8 14h3" />
      </svg>
    );
  if (tab === "anmod")
    return (
      <svg {...props}>
        <path d="M7 3.5h7l4 4v13H7z" />
        <path d="M14 3.5v4h4M10 12.5h5M10 16h3.5" />
      </svg>
    );
  if (tab === "beskeder")
    return (
      <svg {...props}>
        <path d="M5 6.5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-6l-4 3.5v-3.5H7a2 2 0 0 1-2-2z" />
      </svg>
    );
  return (
    <svg {...props}>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 19.5c1.2-3.3 3.8-5 7-5s5.8 1.7 7 5" />
    </svg>
  );
}

/*
 * A panel: a white card with its title underlined in Kestro blue, as the
 * staff apps the owner showed title theirs. A list of days is "flat": no
 * card around the cards, the title centred between two hairlines on the
 * grey page, so each day stands on its own.
 */

/*
 * Everything one tap from the round button (30 November 2026, after the
 * staff apps the owner showed): the tabs, the parts of Vagter and Beskeder,
 * Timer and Mig, the language and signing out. A sheet from the bottom; the
 * round button becomes its close button, where the thumb already is.
 */
function StaffMenu({
  view,
  tab,
  shiftsView,
  messagesView,
  planBadge,
  messageBadge,
  onClose,
  onGo,
  onLogout,
}: {
  view: StaffView;
  tab: Tab;
  shiftsView: "mine" | "open" | "team";
  messagesView: "leader" | "news";
  planBadge: number;
  messageBadge: number;
  onClose: () => void;
  onGo: (tab: Tab, part?: string) => void;
  onLogout: () => void;
}) {
  const t = STAFF_COPY[view.lang];
  const first = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  /* A modal dialog of the browser's own (30 November 2026): the page behind
     it is inert, so Tab stays in the menu and a screen reader reads only
     the menu, and Escape closes it. Once only: the clock re-renders the
     page every second, and an effect that ran on every render threw the
     focus back to the first row each time, so a keyboard never got past it. */
  useEffect(() => {
    const node = sheet.current;
    if (node && !node.open) node.showModal();
    first.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  const badge = (count: number) =>
    count > 0 ? (
      <span className="ms-auto grid h-6 min-w-6 place-items-center rounded-full bg-rose-500 px-1.5 text-xs font-bold text-white">
        {count}
      </span>
    ) : null;
  const main = (id: Tab, icon: React.ReactNode, count = 0) => (
    <li>
      <button
        ref={id === "stempl" ? first : undefined}
        type="button"
        onClick={() => onGo(id)}
        aria-current={tab === id ? "page" : undefined}
        className={`flex min-h-[54px] w-full items-center gap-4 rounded-xl px-3 text-start text-[17px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
          tab === id ? "bg-brand-50 text-brand-700" : "text-ink-700 hover:bg-ink-50"
        }`}
        data-menu-item={id}
      >
        <span className="text-brand-600">{icon}</span>
        {t.tabs[id]}
        {badge(count)}
      </button>
    </li>
  );
  const part = (id: Tab, value: string, label: string, current: boolean) => (
    <li>
      <button
        type="button"
        onClick={() => onGo(id, value)}
        aria-current={current ? "page" : undefined}
        className={`flex min-h-[44px] w-full items-center rounded-xl ps-[3.75rem] pe-3 text-start text-[15px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
          current ? "text-brand-700" : "text-ink-600 hover:bg-ink-50 hover:text-ink-900"
        }`}
        data-menu-part={value}
      >
        {label}
      </button>
    </li>
  );

  return (
    <dialog
      ref={sheet}
      id="staff-menu"
      aria-labelledby="staff-menu-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0 text-ink-900 backdrop:bg-transparent"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-ink-900/40 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        className="absolute inset-x-0 bottom-0 mx-auto max-h-[88dvh] max-w-xl overflow-y-auto rounded-t-[28px] bg-white pb-[calc(env(safe-area-inset-bottom)+6.5rem)] shadow-[0_-20px_50px_-20px_rgba(11,20,38,0.45)]"
        data-staff-menu
      >
        <div aria-hidden="true" className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-ink-200" />
        <p
          id="staff-menu-title"
          className="mx-6 mt-4 inline-block border-b-[3px] border-brand-600 pb-1 font-display text-xl font-extrabold tracking-tight text-ink-900"
        >
          {t.menuTitle}
        </p>
        <ul className="mt-3 space-y-0.5 px-3">
          {main("stempl", <TabIcon tab="stempl" />)}
          {view.leader &&
            main("leder", <Icon name="clipboard" className="h-6 w-6" />, view.leader.count)}
          {main("vagter", <TabIcon tab="vagter" />, planBadge)}
          {part("vagter", "mine", t.segMine, tab === "vagter" && shiftsView === "mine")}
          {part("vagter", "open", t.segOpen, tab === "vagter" && shiftsView === "open")}
          {part("vagter", "team", t.segTeam, tab === "vagter" && shiftsView === "team")}
          {main("timer", <TabIcon tab="timer" />)}
          {main("anmod", <TabIcon tab="anmod" />)}
          {main("beskeder", <TabIcon tab="beskeder" />, messageBadge)}
          {part("beskeder", "leader", t.segLeader, tab === "beskeder" && messagesView === "leader")}
          {part("beskeder", "news", t.segNews, tab === "beskeder" && messagesView === "news")}
          {main("mangler", <Icon name="tool" className="h-6 w-6" />)}
          {main("kolleger", <Icon name="people" className="h-6 w-6" />)}
          {main("mig", <TabIcon tab="mig" />)}
          {main("hjaelp", <Icon name="info" className="h-6 w-6" />)}
        </ul>
        <div className="mx-6 mt-3 flex items-center justify-between gap-3 border-t border-ink-200 pt-3">
          <LanguageSwitch lang={view.lang} label={t.language} />
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex min-h-[44px] items-center gap-2 text-[15px] font-semibold text-ink-700 hover:text-ink-900"
            data-menu-logout
          >
            <Icon name="logout" className="h-5 w-5 text-brand-600" />
            {t.logout}
          </button>
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={t.menuClose}
        className="fixed bottom-[calc(env(safe-area-inset-bottom)+1.75rem)] left-1/2 grid h-[68px] w-[68px] -translate-x-1/2 place-items-center rounded-full bg-white text-brand-600 shadow-[0_10px_24px_-10px_rgba(11,20,38,0.55)] ring-1 ring-ink-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-300"
        data-menu-close
      >
        <Icon name="close" className="h-8 w-8" />
      </button>
    </dialog>
  );
}

/*
 * Everything waiting for an answer, in one place (30 November 2026, after
 * the reference apps' "Tider til godkendelse"): offers a colleague made to
 * this employee, which wait for them, and what they asked for, which waits
 * for a colleague or the manager. Each says who it waits for and goes to
 * where it is answered.
 */
function PendingOverview({ view, onGo }: { view: StaffView; onGo: (tab: Tab) => void }) {
  const t = STAFF_COPY[view.lang];
  const items: { key: string; title: string; status: string; you: boolean; go: Tab }[] = [
    ...view.planTools.offers.map((offer) => ({
      key: `offer-${offer.id}`,
      title: `${t.pendingOfferFrom.replace("{name}", offer.name)}: ${offer.shift}`,
      status: t.pendingYou,
      you: true,
      go: "vagter" as Tab,
    })),
    ...view.planTools.mine
      .filter(
        (swap) => swap.offeredByMe && (swap.status === "offered" || swap.status === "accepted"),
      )
      .map((swap) => ({
        key: `swap-${swap.id}`,
        title: `${t.pendingSwapWith.replace("{name}", swap.name)}: ${swap.shift}`,
        status:
          swap.status === "offered"
            ? t.pendingWaitsFor.replace("{name}", swap.name)
            : t.pendingManager,
        you: false,
        go: "vagter" as Tab,
      })),
    ...view.openShifts.available
      .filter((item) => item.asked)
      .map((item) => ({
        key: `open-${item.id}`,
        title: `${t.pendingOpenShift}: ${upperFirst(item.label)}${t.comma}${item.time}`,
        status: t.pendingManager,
        you: false,
        go: "vagter" as Tab,
      })),
    ...view.absences
      .filter((absence) => absence.status === "requested")
      .map((absence) => ({
        key: `absence-${absence.id}`,
        title: `${absence.label}: ${absence.range}`,
        status: t.pendingManager,
        you: false,
        go: "anmod" as Tab,
      })),
    ...view.requests
      .filter((request) => request.status === "requested")
      .map((request) => ({
        key: `request-${request.id}`,
        title: `${upperFirst(request.what)}: ${request.when}`,
        status: t.pendingManager,
        you: false,
        go: "anmod" as Tab,
      })),
    /* A report of something short or broken waits too, until it is done. */
    ...view.reports
      .filter((report) => report.status !== "done")
      .map((report) => ({
        key: `report-${report.id}`,
        title: `${report.kindLabel}: ${
          report.body.length > 60 ? `${report.body.slice(0, 58).trimEnd()}…` : report.body
        }`,
        status: report.status === "working" ? t.pendingReportWorking : t.pendingManager,
        you: false,
        go: "mangler" as Tab,
      })),
  ];
  return (
    <Section id="pending" title={t.pendingTitle}>
      {items.length === 0 ? (
        <EmptyState icon="inbox" text={t.pendingNone} />
      ) : (
        <ul className="space-y-2.5" data-pending>
          {items.map((item) => (
            <li key={item.key} data-pending-item={item.you ? "you" : "other"}>
              <StripeCard color={item.you ? "rose" : "amber"}>
                <button
                  type="button"
                  onClick={() => onGo(item.go)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-3 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold text-ink-900">{item.title}</span>
                    <span
                      className={`block text-sm ${item.you ? "font-semibold text-rose-700" : "text-ink-600"}`}
                    >
                      {item.status}
                    </span>
                  </span>
                  <Icon name="chevron" className="h-5 w-5 text-ink-500" />
                </button>
              </StripeCard>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/*
 * Colleagues (30 November 2026, after the reference apps' "Medarbejder-
 * søgning"): who works here and when, searchable by name, the employee's
 * own department first. Names, departments and shifts only, as the team
 * plan and a swap already show them; never a phone number or an email.
 */
function ColleaguesView({ view }: { view: StaffView }) {
  const t = STAFF_COPY[view.lang];
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const shown = view.colleagues.filter((person) => person.name.toLowerCase().includes(needle));
  const groups = new Map<string, typeof shown>();
  for (const person of [...shown].sort((a, b) => Number(b.own) - Number(a.own))) {
    const key = person.department ?? t.colleaguesNoDepartment;
    groups.set(key, [...(groups.get(key) ?? []), person]);
  }
  const dot = {
    now: "bg-emerald-500",
    today: "bg-brand-500",
    next: "bg-ink-300",
    none: "bg-ink-200",
  } as const;
  return (
    <Section id="colleagues" title={t.colleaguesTitle} lead={t.colleaguesLead}>
      {view.colleagues.length === 0 ? (
        <EmptyState icon="people" text={t.colleaguesNone} />
      ) : (
        <>
          <label htmlFor="colleague-search" className="sr-only">
            {t.colleaguesSearch}
          </label>
          <div className="relative">
            <Icon
              name="search"
              className="pointer-events-none absolute start-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-500"
            />
            <input
              id="colleague-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t.colleaguesSearch}
              autoComplete="off"
              className={`${field} ps-11`}
              data-colleague-search
            />
          </div>
          {shown.length === 0 ? (
            <EmptyState icon="search" text={t.colleaguesNoMatch} />
          ) : (
            <div className="mt-4 space-y-5">
              {[...groups.entries()].map(([name, people]) => (
                <div key={name}>
                  <h3 className="mb-2 text-sm font-bold text-ink-700">
                    {name}
                    {people[0]?.own && (
                      <span className="ms-2 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">
                        {t.colleaguesYours}
                      </span>
                    )}
                  </h3>
                  <ul className="space-y-2">
                    {people.map((person) => (
                      <li
                        key={person.id}
                        className="flex min-h-[60px] items-center gap-3 rounded-2xl bg-white px-3 py-2 ring-1 ring-ink-200/70"
                        data-colleague={person.name}
                      >
                        <Initials name={person.name} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5 font-semibold text-ink-900">
                            {person.name}
                            {person.leader && (
                              <LeaderCrown className="text-amber-600" label={t.crownLabel} />
                            )}
                          </span>
                          <span className="flex items-center gap-1.5 text-sm text-ink-600">
                            <span
                              aria-hidden="true"
                              className={`h-2 w-2 flex-none rounded-full ${dot[person.status.kind]}`}
                            />
                            {person.status.text}
                          </span>
                        </span>
                        {person.phone && (
                          <CallLink lang={view.lang} name={person.name} phone={person.phone} />
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </Section>
  );
}

/** The clock's seconds, ticking on their own so nothing else redraws with them. */
function LiveClock({ offset, start }: { offset: number; start: number }) {
  const [now, setNow] = useState(start);
  useEffect(() => {
    const tick = () => setNow(Date.now() + offset);
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [offset]);
  return <>{clockFormat.format(new Date(now))}</>;
}

/* The first letter only: CSS capitalize also raised the month ("29. Nov."),
   which Danish writes in lower case. */
const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const signedClass = (minutes: number) =>
  minutes > 0 ? "text-emerald-700" : minutes < 0 ? "text-amber-800" : "text-ink-900";

/** "den 26. nov. og den 27. nov.": a list as a sentence. */
function daysInWords(days: string[], on: string, and: string, lang: StaffLang): string {
  const words = days.map((day) => `${on} ${day}`);
  return words.length < 2
    ? words.join("")
    : `${words.slice(0, -1).join(lang === "fa" ? "، " : ", ")} ${and} ${words.at(-1)}`;
}

export default function StaffClock({ view }: { view: StaffView }) {
  const t = STAFF_COPY[view.lang];
  const router = useRouter();
  const offset = useMemo(() => Date.parse(view.serverNow) - Date.now(), [view.serverNow]);
  /* The minute the worked time is counted to. The seconds on the clock tick
     in LiveClock alone: a tick here redrew every tab, hidden ones too, every
     second (1 December 2026, the owner found the app slow on a phone). */
  const [now, setNow] = useState(() => Date.parse(view.serverNow));
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [note, setNote] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("stempl");
  /* "Ret" on a day under Timer opens the correction under Anmodninger with the day filled in. */
  const [correction, setCorrection] = useState<{ date: string; kind: EventKind } | null>(null);
  const [planWeek, setPlanWeek] = useState(0);
  /* The Vagter tab in three parts, as the planning apps divide it: mine,
     the open ones, and the department's. Beskeder in two: the manager and
     the company news. */
  const [shiftsView, setShiftsView] = useState<"mine" | "open" | "team">("mine");
  const [messagesView, setMessagesView] = useState<"leader" | "news">("leader");
  const newsSent = useRef(false);
  const [newsSeen, setNewsSeen] = useState(false);
  const tabButtons = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});
  const [menuOpen, setMenuOpen] = useState(false);
  /* Where the focus goes when the menu closes: back to the button that
     opened it, or to the new screen's title after choosing from it. */
  const menuButton = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  /* This phone stops getting the employee's notices when they sign out on it. */
  async function logout() {
    await dropPush();
    await post("/api/medarbejder/logout", {});
    router.refresh();
  }

  useEffect(() => {
    const tick = () => setNow(Date.now() + offset);
    tick();
    const timer = window.setInterval(tick, 30_000);
    return () => window.clearInterval(timer);
  }, [offset]);

  /* A notice for a leader can arrive after they stopped being one. */
  const leads = Boolean(view.leader);
  useEffect(() => {
    const fromHash = () => {
      const next = HASH_TAB[window.location.hash.slice(1)];
      if (next && (next !== "leder" || leads)) setTab(next);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [leads]);

  /* Opening the Vagter tab is seeing the changed plan: the mark goes. */
  const seenSent = useRef(false);
  const [planSeen, setPlanSeen] = useState(false);
  useEffect(() => {
    if (tab !== "vagter" || !view.planTools.changed || seenSent.current) return;
    seenSent.current = true;
    setPlanSeen(true);
    void post("/api/medarbejder/plan", { op: "seen" });
  }, [tab, view.planTools.changed]);
  /* The news counts as read once its part of Beskeder has been opened. */
  useEffect(() => {
    if (tab !== "beskeder" || messagesView !== "news" || !view.newsUnread || newsSent.current) {
      return;
    }
    newsSent.current = true;
    setNewsSeen(true);
    void post("/api/medarbejder/message", { newsSeen: true });
  }, [tab, messagesView, view.newsUnread]);
  const messageBadge = view.unread + (newsSeen ? 0 : view.newsUnread);
  /* Offers waiting for an answer, and a changed plan until it has been looked at. */
  const planBadge = view.planTools.offers.length + (view.planTools.changed && !planSeen ? 1 : 0);
  /* The header says where you are, the part of Vagter included. */
  const screenTitle =
    tab === "vagter"
      ? shiftsView === "open"
        ? t.segOpen
        : shiftsView === "team"
          ? t.segTeam
          : t.segMine
      : t.tabs[tab];

  function choose(next: Tab, focus = false) {
    setTab(next);
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${window.location.search}#${next}`,
    );
    window.scrollTo({ top: 0 });
    if (focus) tabButtons.current[next]?.focus();
  }

  /* Today's own shift, not begun, not clocked in and not already offered:
     "Jeg kan ikke komme i dag" sits under it on the first screen. */
  const todayShift = view.todayTeam.mine?.time.split("–")[0] ?? "";
  const todayReleasable =
    Boolean(todayShift) &&
    view.planTools.nowTime < todayShift &&
    view.state === "out" &&
    !view.planTools.releases.some(
      (item) =>
        item.date === view.today &&
        (item.status === "open" || item.status === "requested"),
    ) &&
    !view.planTools.openOffers.includes(view.today);

  const elapsed = Math.max(0, Math.floor((now - Date.parse(view.serverNow)) / 60_000));
  const workedToday = view.todayWorked + (view.state === "in" ? elapsed : 0);

  /* Late, early or overtime: the server asks why, and the buttons give way
     to two ready answers and a third to write. */
  const [ask, setAsk] = useState<{ kind: EventKind; deviation: Deviation; minutes: number } | null>(
    null,
  );
  const [otherOpen, setOtherOpen] = useState(false);
  const [otherText, setOtherText] = useState("");

  async function stamp(kind: EventKind, reason?: { code: ReasonCode; text?: string }) {
    setBusy(kind);
    setMessage(null);
    const { status, data } = await post("/api/medarbejder/stamp", {
      kind,
      note: note.trim() || null,
      reason,
    });
    setBusy(null);
    if (status === 401) return router.refresh();
    if (status === 422 && data.reason === "reason_required") {
      setAsk({
        kind,
        deviation: data.deviation as Deviation,
        minutes: Number(data.minutes) || 0,
      });
      setOtherOpen(false);
      return;
    }
    if (status === 422 && data.reason === "reason_text") {
      setOtherOpen(true);
      return;
    }
    if (data.ok) {
      setAsk(null);
      setOtherOpen(false);
      setOtherText("");
      setNote("");
      setNoteOpen(false);
      const at =
        typeof data.at === "string" ? clockFormat.format(new Date(data.at)).slice(0, 5) : "";
      setMessage({ ok: true, text: `${KIND_LABEL[view.lang][kind]} ${t.at} ${at}` });
    } else {
      setMessage({ ok: false, text: status === 409 ? t.notAllowed : t.error });
    }
    router.refresh();
  }

  const status =
    view.state === "out"
      ? t.statusOut
      : `${view.state === "in" ? t.statusIn : t.statusBreak} ${view.sinceTime}`;

  /* "Syg i dag": asked once more before it is sent, because a sick day is
     recorded at once and a thumb on the wrong button should not do that. */
  const [sickAsk, setSickAsk] = useState(false);
  async function reportSick() {
    setBusy("sick");
    const { status: code, data } = await post("/api/medarbejder/absence", { sickToday: true });
    setBusy(null);
    setSickAsk(false);
    if (code === 401) return router.refresh();
    setMessage(
      data.ok
        ? { ok: true, text: t.sickDone }
        : { ok: false, text: t.absenceProblem[String(data.reason)] ?? t.error },
    );
    router.refresh();
  }

  /* The manager's messages count as read when the tab is opened. */
  useEffect(() => {
    if (tab !== "beskeder" || view.unread === 0) return;
    void post("/api/medarbejder/message", { read: true }).then(() => router.refresh());
  }, [tab, view.unread, router]);

  return (
    <div className="pb-36">
      {/* The screen's name in the middle, as a staff app says where you are;
          the mark on the left, the person on the right opens Mig. */}
      {/* The header's row has the main column's width and padding, so the mark
          and the person stand over the cards' edges, not 24px outside them. */}
      <header className="sticky top-0 z-30 bg-white/95 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] shadow-[0_1px_0_rgba(11,20,38,0.07),0_8px_20px_-18px_rgba(11,20,38,0.5)] backdrop-blur-md">
        <div className="mx-auto grid max-w-4xl grid-cols-[48px_minmax(0,1fr)_48px] items-center gap-3 px-4 sm:px-6">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-600 shadow-[0_6px_14px_-8px_rgba(30,64,255,0.9)]">
            <Logo tone="light" className="h-6 w-auto" idPrefix="staff" />
            <span className="sr-only">Kestro {t.title}</span>
          </span>
          <h1
            ref={titleRef}
            tabIndex={-1}
            className="truncate text-center font-display text-[22px] font-extrabold tracking-tight text-brand-600 focus:outline-none"
            data-screen-title
          >
            {screenTitle}
          </h1>
          <button
            type="button"
            onClick={() => choose("mig")}
            aria-label={t.meOpen}
            aria-current={tab === "mig" ? "page" : undefined}
            data-open-me
            className={`inline-flex h-12 w-12 items-center justify-center rounded-full transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
              tab === "mig"
                ? "ring-2 ring-brand-500 ring-offset-2"
                : "hover:ring-2 hover:ring-brand-200"
            }`}
          >
            <Initials name={view.name} me />
          </button>
        </div>
      </header>

      {/* The bar where the thumb is: four tabs in Kestro blue and, in the
          middle, the round button that opens everything else. */}
      <nav aria-label={t.tabsLabel} className="fixed inset-x-0 bottom-0 z-30">
        <div className="relative mx-auto max-w-xl">
          <div
            role="tablist"
            aria-label={t.tabsLabel}
            className="grid grid-cols-5 bg-brand-600 pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_30px_-18px_rgba(11,20,38,0.6)] sm:rounded-t-3xl"
          >
            {BAR.map((id, index) => {
              if (id === null) return <span key="menu" aria-hidden="true" />;
              const selected = tab === id;
              const tabs = BAR.filter((item): item is BarTab => item !== null);
              const at = tabs.indexOf(id);
              return (
                <button
                  key={id}
                  ref={(element) => {
                    tabButtons.current[id] = element;
                  }}
                  type="button"
                  role="tab"
                  id={`tab-${id}`}
                  aria-selected={selected}
                  aria-controls={`panel-${id}`}
                  tabIndex={selected || (!BAR.includes(tab as BarTab) && index === 0) ? 0 : -1}
                  onClick={() => choose(id)}
                  onKeyDown={(event) => {
                    const step =
                      event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
                    if (!step) return;
                    event.preventDefault();
                    choose(tabs[(at + step + tabs.length) % tabs.length], true);
                  }}
                  className={`relative flex min-h-[64px] min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-[11px] font-semibold tracking-[-0.01em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white ${
                    selected ? "text-white" : "text-white/80 hover:text-white"
                  }`}
                >
                  <span
                    className={`relative grid h-8 w-12 place-items-center rounded-full transition-colors ${
                      selected ? "bg-white/20" : ""
                    }`}
                  >
                    <TabIcon tab={id} />
                    {id === "vagter" && planBadge > 0 && (
                      <span
                        className="absolute -end-1 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[11px] font-bold leading-none text-white ring-2 ring-brand-600"
                        data-plan-badge={planBadge}
                      >
                        {planBadge}
                        <span className="sr-only"> {t.badgeWaiting}</span>
                      </span>
                    )}
                    {id === "beskeder" && messageBadge > 0 && (
                      <span
                        className="absolute -end-1 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[11px] font-bold leading-none text-white ring-2 ring-brand-600"
                        data-unread={messageBadge}
                      >
                        {messageBadge}
                        <span className="sr-only"> {t.badgeUnread}</span>
                        <span className="sr-only"> {{ da: "nye", en: "new", fa: "تازه" }[view.lang]}</span>
                      </span>
                    )}
                  </span>
                  <span className="max-w-full truncate">{t.tabs[id]}</span>
                </button>
              );
            })}
          </div>
          <button
            ref={menuButton}
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label={
              view.leader?.count
                ? `${t.menuOpen}${t.comma}${view.leader.count} ${t.badgeWaiting}`
                : t.menuOpen
            }
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            aria-controls="staff-menu"
            data-menu-open
            className="absolute -top-7 left-1/2 grid h-[68px] w-[68px] -translate-x-1/2 place-items-center rounded-full bg-white text-brand-600 shadow-[0_10px_24px_-10px_rgba(11,20,38,0.55)] ring-1 ring-ink-200 transition motion-safe:active:scale-[0.96] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-300"
          >
            <Icon name="menu" className="h-8 w-8" />
            {view.leader && view.leader.count > 0 && (
              <span
                aria-hidden="true"
                className="absolute -end-0.5 -top-0.5 grid h-6 min-w-6 place-items-center rounded-full bg-rose-500 px-1.5 text-xs font-bold text-white ring-2 ring-white"
                data-menu-badge={view.leader.count}
              >
                {view.leader.count}
              </span>
            )}
          </button>
        </div>
      </nav>

      {menuOpen && (
        <StaffMenu
          view={view}
          tab={tab}
          shiftsView={shiftsView}
          messagesView={messagesView}
          planBadge={planBadge}
          messageBadge={messageBadge}
          onClose={() => {
            setMenuOpen(false);
            window.requestAnimationFrame(() => menuButton.current?.focus());
          }}
          onGo={(next, part) => {
            setMenuOpen(false);
            if (next === "vagter" && part) setShiftsView(part as "mine" | "open" | "team");
            if (next === "beskeder" && part) setMessagesView(part as "leader" | "news");
            choose(next);
            window.requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
          }}
          onLogout={logout}
        />
      )}

      <main id="indhold" className="mx-auto mt-5 w-full max-w-4xl px-4 sm:px-6">
        {/* ---- Stempl ---- */}
        <div
          role="tabpanel"
          id="panel-stempl"
          aria-labelledby="tab-stempl"
          hidden={tab !== "stempl"}
        >
          {/* On a wide screen the clock holds the left column and today, then
              who works today, stack on the right; the team had the whole row
              under both, and the short "I dag" card left a hole beside the
              clock. */}
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2 lg:grid-rows-[auto_1fr]">
            {/* The clock: what the employee came for, first and largest. */}
            <section
              aria-labelledby="clock-title"
              className={`${CARD} min-w-0 p-5 sm:p-7 lg:row-span-2`}
            >
              <h2 id="clock-title" className="text-sm font-semibold text-ink-700">
                {view.name}
                <span className="font-normal text-ink-600">
                  {view.lang === "fa" ? "، شماره‌ی" : view.lang === "da" ? ", nr." : ", no."} {view.number}
                </span>
              </h2>
              {view.missingEnd.length > 0 && (
                <p
                  className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm leading-[1.6] text-amber-800"
                  data-missing-end
                >
                  {t.missingEnd(daysInWords(view.missingEnd, t.on, t.and, view.lang))}{" "}
                  <button
                    type="button"
                    onClick={() => {
                      const date = view.missingEndDates.at(-1);
                      if (date) setCorrection({ date, kind: "out" });
                      choose("anmod");
                      window.setTimeout(
                        () => document.getElementById("correction-time")?.focus(),
                        50,
                      );
                    }}
                    className="inline-flex min-h-[44px] items-center font-semibold text-amber-50 underline underline-offset-4"
                    data-missing-fix
                  >
                    {t.fixMissing.out}
                  </button>
                </p>
              )}
              <p className="mt-3 font-display text-5xl font-extrabold tabular-nums tracking-tight text-ink-900 sm:text-6xl">
                <LiveClock offset={offset} start={Date.parse(view.serverNow)} />
              </p>
              <p className="mt-1 text-sm text-ink-600">
                <span>{upperFirst(view.todayLabel)}</span>
                {view.plannedToday && (
                  <span data-planned-today>
                    {t.comma}
                    {t.plannedToday.toLowerCase()} {view.plannedToday}
                  </span>
                )}
              </p>
              <p
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-ink-50 px-3 py-1.5 text-sm font-semibold text-ink-900"
                data-staff-state={view.state}
              >
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rounded-full ${
                    view.state === "in"
                      ? "bg-emerald-400"
                      : view.state === "break"
                        ? "bg-amber-400"
                        : "bg-ink-300"
                  }`}
                />
                {status}
              </p>
              {/* Today's shift is already on the date line: said once. */}
              {view.state === "out" &&
                view.nextShift &&
                !(view.plannedToday && view.nextShift.when === t.todayWord) && (
                  <p className="mt-3 text-sm text-ink-700" data-next-shift-line>
                    {t.nextShift}:{" "}
                    {view.nextShift.when.toLowerCase() === view.nextShift.date.toLowerCase()
                      ? upperFirst(view.nextShift.date)
                      : view.nextShift.when.toLowerCase()}{" "}
                    {view.nextShift.time}
                    {view.nextShift.task ? `${t.comma}${view.nextShift.task}` : ""}
                  </p>
                )}

              {/* What just happened, said where the eye is: above the buttons
                  that changed, not in small print under a note field. */}
              <div aria-live="polite">
                {message && (
                  <p
                    className={`mt-4 flex items-center gap-2 rounded-lg px-3 py-2.5 text-base font-semibold ${
                      message.ok ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"
                    }`}
                    data-stamp-message
                  >
                    {message.ok && (
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                        className="h-5 w-5 flex-none"
                      >
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    )}
                    {message.text}
                  </p>
                )}
              </div>

              {ask ? (
                <ReasonSheet
                  lang={view.lang}
                  ask={ask}
                  busy={busy !== null}
                  otherOpen={otherOpen}
                  otherText={otherText}
                  onOther={() => setOtherOpen(true)}
                  onOtherText={setOtherText}
                  onChoose={(code) =>
                    stamp(ask.kind, code === "other" ? { code, text: otherText } : { code })
                  }
                  onBack={() => {
                    setAsk(null);
                    setOtherOpen(false);
                  }}
                />
              ) : (
                <div className="mt-5 grid gap-3">
                  {view.allowed.map((kind, index) => (
                    <button
                      key={kind}
                      type="button"
                      data-stamp={kind}
                      disabled={busy !== null}
                      onClick={() => stamp(kind)}
                      className={`${index === 0 ? primaryButton : secondaryButton} min-h-[64px] w-full text-lg`}
                    >
                      {ACTION_LABEL[view.lang][kind]}
                    </button>
                  ))}
                </div>
              )}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4">
                {noteOpen ? (
                  <div className="w-full">
                    <label htmlFor="stamp-note" className="text-sm text-ink-600">
                      {t.note}
                    </label>
                    <input
                      id="stamp-note"
                      value={note}
                      maxLength={200}
                      onChange={(event) => setNote(event.target.value)}
                      className={`${field} mt-1.5 min-h-[44px] text-sm`}
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    className={quietButton}
                    onClick={() => setNoteOpen(true)}
                    data-add-note
                  >
                    {t.addNote}
                  </button>
                )}
                {view.state === "out" && !view.sickToday && !sickAsk && (
                  <button
                    type="button"
                    className={quietButton}
                    onClick={() => setSickAsk(true)}
                    data-sick-today
                  >
                    {t.sickToday}
                  </button>
                )}
                {view.sickToday && (
                  <p
                    className="inline-flex min-h-[44px] items-center text-sm text-ink-700"
                    data-sick-registered
                  >
                    {t.sickAlready}
                  </p>
                )}
              </div>
              {sickAsk && (
                <div
                  className="mt-3 rounded-lg border border-ink-200 bg-ink-50 p-3"
                  role="group"
                  aria-label={t.sickConfirm}
                >
                  <p className="text-sm font-semibold text-ink-900">{t.sickConfirm}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={smallButton}
                      disabled={busy !== null}
                      onClick={reportSick}
                      data-sick-confirm
                    >
                      {t.sickYes}
                    </button>
                    <button type="button" className={quietButton} onClick={() => setSickAsk(false)}>
                      {t.sickNo}
                    </button>
                  </div>
                </div>
              )}
            </section>

            <Section id="today" title={t.today}>
              <dl className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-ink-50 p-3">
                  <dt className="text-sm text-ink-600">{t.worked}</dt>
                  <dd className="mt-0.5 font-display text-2xl font-extrabold tabular-nums">
                    {formatMinutes(workedToday)}
                  </dd>
                </div>
                <div className="rounded-lg bg-ink-50 p-3">
                  <dt className="text-sm text-ink-600">{t.breaks}</dt>
                  <dd className="mt-0.5 font-display text-2xl font-extrabold tabular-nums">
                    {formatMinutes(view.todayBreak)}
                  </dd>
                </div>
                {view.pay && (
                  <div className="col-span-2 rounded-lg bg-ink-50 p-3">
                    <dt className="text-sm text-ink-600">{t.payToday}</dt>
                    <dd
                      className="mt-0.5 font-display text-2xl font-extrabold tabular-nums"
                      data-pay-today
                    >
                      {kroner(Math.round((workedToday / 60) * view.pay.rateOre), view.lang)}
                    </dd>
                  </div>
                )}
              </dl>
              {view.todayEvents.length ? (
                /* The day's stamps on a spine, a dot per stamp in its kind's
                   colour, as a staff app shows a day. */
                <ol className="relative mt-5 space-y-3.5 ps-7" data-today-timeline>
                  <span
                    aria-hidden="true"
                    className="absolute bottom-2 start-[7px] top-2 w-px bg-ink-200"
                  />
                  {view.todayEvents.map((event) => (
                    <li key={event.id} className="relative text-sm">
                      <span
                        aria-hidden="true"
                        className={`absolute -start-7 top-[3px] h-[15px] w-[15px] rounded-full border-[3px] border-white ${
                          event.voided
                            ? "bg-ink-300"
                            : event.kind === "in"
                              ? "bg-emerald-400"
                              : event.kind === "out"
                                ? "bg-rose-300"
                                : "bg-amber-300"
                        }`}
                      />
                      <span className="flex items-baseline justify-between gap-3">
                        <span
                          className={
                            event.voided
                              ? "text-ink-600 line-through"
                              : "font-semibold text-ink-900"
                          }
                        >
                          {KIND_LABEL[view.lang][event.kind]}
                        </span>
                        <span
                          className={`font-semibold tabular-nums ${event.voided ? "text-ink-600 line-through" : "text-ink-900"}`}
                        >
                          {event.time}
                        </span>
                      </span>
                      <span className="block text-xs text-ink-600">
                        {SOURCE_LABEL[view.lang][event.source]}
                      </span>
                      {event.note && (
                        <span className="block text-[13px] leading-5 text-ink-600">
                          {event.note}
                        </span>
                      )}
                      {event.voided && (
                        <span className="block text-xs text-ink-600">
                          {t.voided}: {event.voidedReason}
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-4 text-sm text-ink-600">{t.noEvents}</p>
              )}
            </Section>
            {/* Who works today and what each does: part of today, so here. */}
            {(view.todayTeam.mine || view.todayTeam.crew.length > 0) && (
              <div className="min-w-0">
                <TodayTeam
                  lang={view.lang}
                  team={view.todayTeam}
                  onRelease={
                    todayReleasable
                      ? () => {
                          setShiftsView("mine");
                          choose("vagter");
                          /* The sheet lives in Mine vagter: open it once that is drawn. */
                          window.setTimeout(() => {
                            document
                              .querySelector<HTMLButtonElement>(
                                `[data-shift-open="${view.today}"]`,
                              )
                              ?.click();
                            document
                              .querySelector<HTMLButtonElement>(
                                `[data-release-open="${view.today}"]`,
                              )
                              ?.click();
                          }, 0);
                        }
                      : undefined
                  }
                />
              </div>
            )}
          </div>
        </div>

        {/* ---- Vagter ---- */}
        <div
          role="tabpanel"
          id="panel-vagter"
          aria-labelledby="tab-vagter"
          hidden={tab !== "vagter"}
        >
          <Segments
            label={t.segLabel}
            value={shiftsView}
            onChange={setShiftsView}
            options={[
              { value: "mine", label: t.segMine },
              {
                value: "open",
                label: t.segOpen,
                count: view.openShifts.available.filter((item) => !item.asked).length,
              },
              { value: "team", label: t.segTeam },
            ]}
          />
          {shiftsView === "open" && <OpenShiftsView lang={view.lang} open={view.openShifts} />}
          {shiftsView === "team" && (
            <TeamPlanView lang={view.lang} title={view.team.title} weeks={view.team.weeks} />
          )}
          {/* `hidden` alone loses to the grid class's display, so the class decides. */}
          <div
            hidden={shiftsView !== "mine"}
            className={`${shiftsView === "mine" ? "grid" : "hidden"} grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:grid-rows-[auto_1fr]`}
          >
            <div className="min-w-0 space-y-5">
              <section
                aria-labelledby="next-title"
                className={`${CARD} min-w-0 p-5 sm:p-6`}
                data-next-shift
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 id="next-title" className="text-sm font-semibold text-ink-700">
                      {t.nextShift}
                    </h2>
                    {view.nextShift && (
                      <p className="mt-1 font-display text-2xl font-extrabold tracking-tight text-ink-900">
                        {upperFirst(view.nextShift.when)}
                      </p>
                    )}
                  </div>
                  <Initials name={view.name} me />
                </div>
                {view.nextShift ? (
                  <>
                    {view.nextShift.when !== view.nextShift.date && (
                      <p className="text-sm text-ink-600">{upperFirst(view.nextShift.date)}</p>
                    )}
                    {/* Start and end apart and large, as a shift app shows them. */}
                    <div className="mt-4 flex items-end justify-between gap-4">
                      <p>
                        <span className="block text-xs text-ink-600">{t.startLabel}</span>
                        <span className="block font-display text-4xl font-extrabold tabular-nums tracking-tight text-ink-900">
                          {view.nextShift.time.split("–")[0]}
                        </span>
                      </p>
                      <p className="text-end">
                        <span className="block text-xs text-ink-600">{t.endLabel}</span>
                        <span className="block font-display text-4xl font-extrabold tabular-nums tracking-tight text-ink-900">
                          {view.nextShift.time.split("–")[1]}
                        </span>
                      </p>
                    </div>
                    <span className="sr-only">{view.nextShift.time}</span>
                    {view.nextShift.task && (
                      <p className="mt-3 text-sm text-ink-700" data-next-task>
                        {t.sheetTask}:{" "}
                        <span className="font-display text-lg font-extrabold text-ink-900">
                          {view.nextShift.task}
                        </span>
                      </p>
                    )}
                    {(view.nextShift.typeName || view.nextShift.department) && (
                      <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-ink-900">
                        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brand-300" />
                        {[view.nextShift.typeName, view.nextShift.department]
                          .filter(Boolean)
                          .join(view.lang === "fa" ? "، " : ", ")}
                      </p>
                    )}
                    <p className="mt-1 text-sm text-ink-600">
                      {view.nextShift.breakMinutes
                        ? `${upperFirst(t.breakShort)} ${view.nextShift.breakMinutes} ${t.minutesShort}`
                        : ""}
                      {view.nextShift.note
                        ? `${view.nextShift.breakMinutes ? ". " : ""}${view.nextShift.note}`
                        : ""}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-ink-600">
                    {view.shiftWeeks.some((week) => week.days.some((day) => day.source === "norm"))
                      ? t.noNextShiftNorm
                      : t.noNextShift}
                  </p>
                )}
              </section>

              <PlanNotices lang={view.lang} tools={view.planTools} />
            </div>

            {/* The week takes the right column on a wide screen; the cards
                about the plan (calendar, "Kan ikke", working time) sit under
                the next shift on the left, where a column of empty grey stood
                below one card. On a phone the order is unchanged. */}
            <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
              <Section id="plan" title={t.shiftsTitle} lead={t.shiftsLead} flat>
                {/* One week at a time, as a staff app shows it: the week, its
                  hours, and a step either way. Four weeks in one list was a
                  scroll past days nobody was asking about. */}
                {(() => {
                  const shown = view.shiftWeeks[planWeek] ?? view.shiftWeeks[0];
                  const planned = shown.days.reduce(
                    (sum, day) => sum + (day.time || day.source === "norm" ? day.minutes : 0),
                    0,
                  );
                  return (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          className={smallButton}
                          disabled={planWeek === 0}
                          data-plan-step="previous"
                          onClick={() => setPlanWeek((value) => Math.max(0, value - 1))}
                        >
                          <span aria-hidden="true">{t.previousWeek}</span>
                          <span className="sr-only">{t.previousWeekLabel}</span>
                        </button>
                        <p className="min-w-0 text-center" data-plan-week={shown.number}>
                          <span className="block font-semibold text-ink-900">
                            {t.weekWord} {shown.number}
                          </span>
                          <span className="block text-xs tabular-nums text-ink-600">
                            {shown.range}
                          </span>
                          <span className="block text-xs tabular-nums text-ink-600">
                            {formatMinutes(planned)} {t.hoursShort}
                          </span>
                        </p>
                        <button
                          type="button"
                          className={smallButton}
                          disabled={planWeek >= view.shiftWeeks.length - 1}
                          data-plan-step="next"
                          onClick={() =>
                            setPlanWeek((value) => Math.min(view.shiftWeeks.length - 1, value + 1))
                          }
                        >
                          <span aria-hidden="true">{t.nextWeek}</span>
                          <span className="sr-only">{t.nextWeekLabel}</span>
                        </button>
                      </div>
                      {/* A day is a date column and a card, the shift's type
                          down its edge, as a staff app lists a week. */}
                      <ul className="mt-4 space-y-2.5">
                        {shown.days.map((day) => {
                          const actions = (
                            <DayActions
                              lang={view.lang}
                              tools={view.planTools}
                              date={day.date}
                              planned={day.source === "plan" && Boolean(day.time)}
                              detail={day.detail ?? undefined}
                              off={Boolean(day.absence || day.holiday)}
                              today={view.today}
                              left={
                                <>
                                  <span className="sr-only">{upperFirst(day.label)}. </span>
                                  {day.time ? (
                                    <span className="block text-base font-semibold tabular-nums text-ink-900">
                                      {day.time}
                                    </span>
                                  ) : (
                                    <span className="block text-ink-700">
                                      {day.source === "norm"
                                        ? `${t.shiftsNorm}${t.comma}${formatMinutes(day.minutes)}`
                                        : (day.absence ?? day.holiday ?? t.dayOff)}
                                    </span>
                                  )}
                                  {day.task && (
                                    <span
                                      className="mt-0.5 inline-flex rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-800"
                                      data-day-task
                                    >
                                      {day.task}
                                    </span>
                                  )}
                                  {day.detail && (day.detail.typeName || day.detail.department) && (
                                    <span className="block text-xs text-ink-600">
                                      {[day.detail.typeName, day.detail.department]
                                        .filter(Boolean)
                                        .join(view.lang === "fa" ? "، " : ", ")}
                                    </span>
                                  )}
                                  {(day.today || day.changed) && (
                                    <span className="mt-1 flex flex-wrap gap-1.5">
                                      {day.today && (
                                        <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">
                                          {t.todayWord}
                                        </span>
                                      )}
                                      {day.changed && (
                                        <span
                                          className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800"
                                          data-plan-new
                                        >
                                          {t.planNew}
                                        </span>
                                      )}
                                    </span>
                                  )}
                                  {day.time && (day.holiday || day.absence || day.note) && (
                                    <span className="block text-xs text-ink-600">
                                      {[day.absence, day.holiday, day.note]
                                        .filter(Boolean)
                                        .join(". ")}
                                    </span>
                                  )}
                                  {!day.time && day.note && (
                                    <span className="block text-[13px] leading-5 text-ink-600">
                                      {day.note}
                                    </span>
                                  )}
                                  {day.coworkers && (
                                    <span
                                      className="block text-[13px] leading-5 text-ink-600"
                                      data-coworkers
                                    >
                                      {t.coworkers} {day.coworkers}
                                    </span>
                                  )}
                                </>
                              }
                              right={
                                day.time ? (
                                  <>
                                    <span className="block text-sm font-semibold text-ink-900">
                                      {formatMinutes(Math.max(0, day.minutes))} {t.hoursAbbr}
                                    </span>
                                    {day.breakMinutes > 0 && (
                                      <span className="block text-xs text-ink-600">
                                        {t.breakShort} {day.breakMinutes} {t.minutesShort}
                                      </span>
                                    )}
                                  </>
                                ) : null
                              }
                            />
                          );
                          return (
                            <li
                              key={day.date}
                              data-plan-day={day.date}
                              /* Faded, not washed out: at 70% the grey under a past
                                 day fell to 3.6:1 (axe, 8 December 2026); at 85% the
                                 lightest text there, ink-600, keeps 5.2:1. */
                              className={`flex gap-3 ${day.past && !day.today ? "opacity-[0.85]" : ""}`}
                            >
                              <DateBadge
                                weekday={day.weekdayShort}
                                day={day.dayNumber}
                                today={day.today}
                              />
                              <div className="min-w-0 flex-1">
                                {day.time ? (
                                  <StripeCard color={day.color} muted={day.source !== "plan"}>
                                    {actions}
                                  </StripeCard>
                                ) : (
                                  <div
                                    className={`min-w-0 rounded-2xl px-4 py-2.5 text-sm ${
                                      day.source === "norm"
                                        ? "border border-dashed border-ink-300 bg-white/70"
                                        : "bg-white/60 ring-1 ring-ink-200/70"
                                    }`}
                                  >
                                    {actions}
                                  </div>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </>
                  );
                })()}
              </Section>
            </div>

            <div className="min-w-0 space-y-5 lg:col-start-1">
              <Section id="calendar-sync" title={t.calSyncTitle} lead={t.calSyncLead}>
                <CalendarSync lang={view.lang} feed={view.calendarFeed} />
              </Section>
              <AvailabilityView lang={view.lang} tools={view.planTools} />
              <Section id="hours" title={t.scheduleTitle}>
                {view.workingHours.kind === "hourly" ? (
                  <p className="text-sm leading-[1.6] text-ink-600">{t.scheduleHourly}</p>
                ) : view.workingHours.kind === "spread" ? (
                  <p className="text-sm leading-[1.6] text-ink-600">
                    {t.scheduleNone} {formatMinutes(view.workingHours.weeklyMinutes)} {t.perWeek}.
                  </p>
                ) : (
                  <>
                    <ul className="divide-y divide-ink-200 text-sm">
                      {view.workingHours.days.map((day) => (
                        <li key={day.name} className="flex justify-between gap-3 py-1.5">
                          <span className="text-ink-900">{day.name}</span>
                          <span className="tabular-nums text-ink-700">
                            {day.time
                              ? `${day.time} (${formatMinutes(day.minutes)})`
                              : t.scheduleOff}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 text-sm text-ink-600">
                      {formatMinutes(view.workingHours.weeklyMinutes)} {t.perWeek}
                    </p>
                  </>
                )}
              </Section>
            </div>
          </div>
        </div>

        {/* ---- Timer ---- */}
        <div role="region" id="panel-timer" aria-label={t.tabs.timer} hidden={tab !== "timer"}>
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2">
            <div className="min-w-0 space-y-5">
              {view.workingHours.kind === "hourly" ? (
                <Section id="balance" title={`${t.worked}${t.comma}${view.month.label}`}>
                  <p
                    className="font-display text-4xl font-extrabold tabular-nums text-ink-900"
                    data-staff-balance
                  >
                    {formatMinutes(view.month.worked)}
                  </p>
                </Section>
              ) : (
                <Section id="balance" title={t.balanceTitle} lead={t.balanceShort}>
                  <p
                    className={`font-display text-4xl font-extrabold tabular-nums ${signedClass(view.balance)}`}
                    data-staff-balance
                  >
                    {formatMinutes(view.balance, true)}
                  </p>
                  <details className="mt-3 text-sm">
                    <summary className="inline-flex min-h-[44px] cursor-pointer items-center font-semibold text-brand-700 hover:text-ink-900">
                      {t.balanceHow}
                    </summary>
                    <p className="mt-1 leading-[1.6] text-ink-600">{t.balanceLead}</p>
                  </details>
                </Section>
              )}

              <Section id="pay" title={t.payTitle} lead={view.pay ? t.payLead : undefined}>
                {view.pay ? (
                  <>
                    <p
                      className="font-display text-4xl font-extrabold tabular-nums text-ink-900"
                      data-pay-month
                    >
                      {kroner(view.pay.monthOre, view.lang)}
                    </p>
                    <dl className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 text-sm">
                      <dt className="text-ink-600">{t.payRate}</dt>
                      <dd className="text-end tabular-nums" data-pay-rate>
                        {kroner(view.pay.rateOre, view.lang)}
                      </dd>
                      <dt className="text-ink-600">
                        {t.payHours}, {view.pay.monthLabel}
                      </dt>
                      <dd className="text-end tabular-nums">
                        {formatMinutes(view.pay.monthMinutes)}
                      </dd>
                    </dl>
                  </>
                ) : (
                  <p className="text-sm text-ink-600">{t.payNone}</p>
                )}
              </Section>

              {view.holiday && (
                <Section id="ferie" title={t.holidayTitle} lead={t.holidayLead}>
                  <p
                    className="font-display text-4xl font-extrabold tabular-nums text-ink-900"
                    data-holiday-left
                  >
                    {decimal(view.holiday.left, view.lang)}{" "}
                    <span className="text-base font-semibold text-ink-700">{t.holidayLeft}</span>
                  </p>
                  <dl className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 text-sm">
                    <dt className="text-ink-600">{t.holidayEarned}</dt>
                    <dd className="text-end tabular-nums">
                      {decimal(view.holiday.earned, view.lang)}
                    </dd>
                    <dt className="text-ink-600">{t.holidayUsed}</dt>
                    <dd className="text-end tabular-nums">
                      {decimal(view.holiday.used, view.lang)}
                    </dd>
                    {view.holiday.adjustment !== 0 && (
                      <>
                        <dt className="text-ink-600">{t.holidayAdjusted}</dt>
                        <dd className="text-end tabular-nums">
                          {view.holiday.adjustment > 0 ? "+" : ""}
                          {decimal(view.holiday.adjustment, view.lang)}
                        </dd>
                      </>
                    )}
                    <dt className="text-ink-600">{t.holidayPeriod}</dt>
                    <dd className="text-end">
                      {view.holiday.from} – {view.holiday.to}
                    </dd>
                  </dl>
                </Section>
              )}

              <Section
                id="absence-year"
                title={t.absenceYearTitle.replace("{year}", view.absenceYear.year)}
                lead={t.absenceYearLead}
              >
                {view.absenceYear.rows.length === 0 ? (
                  <p className="text-sm text-ink-700" data-absence-year-none>
                    {t.absenceYearNone}
                  </p>
                ) : (
                  <dl className="divide-y divide-ink-200 text-sm" data-absence-year>
                    {view.absenceYear.rows.map((row) => (
                      <div key={row.kind} className="flex justify-between gap-3 py-2">
                        <dt className="text-ink-700">{row.label}</dt>
                        <dd className="font-semibold tabular-nums text-ink-900">
                          {decimal(row.days, view.lang)}{" "}
                          {row.days === 1 ? t.dayOne : t.dayMany}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
                {view.absenceYear.waiting > 0 && (
                  <button
                    type="button"
                    onClick={() => choose("anmod")}
                    className={`${quietButton} -ms-0.5 mt-2`}
                    data-absence-year-waiting
                  >
                    {t.absenceYearWaiting.replace("{count}", String(view.absenceYear.waiting))}
                  </button>
                )}
              </Section>
              <Section id="statements" title={t.statementsTitle} lead={t.statementsLead}>
                {/* The months to download, as a staff app lists its pay slips:
                    a blue head row, then a white row a month. */}
                <div
                  aria-hidden="true"
                  className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_3rem] items-center rounded-full bg-brand-600 px-4 py-2.5 text-sm font-bold text-white"
                >
                  <span>{t.statementsHeadMonth}</span>
                  <span>{t.statementsHeadPeriod}</span>
                  <span className="text-end">{t.statementsHeadDownload}</span>
                </div>
                <ul className="mt-2 space-y-2">
                  {view.statements.map((item) => (
                    <li key={item.month}>
                      <a
                        href={`/api/medarbejder/timeseddel?maaned=${item.month}&sprog=${view.lang}`}
                        download
                        aria-label={t.statementDownloadLabel.replace(
                          "{month}",
                          item.label.toLowerCase(),
                        )}
                        className="grid min-h-[60px] grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_3rem] items-center rounded-2xl bg-white px-4 py-2 shadow-[0_1px_2px_rgba(11,20,38,0.05),0_8px_20px_-14px_rgba(11,20,38,0.3)] ring-1 ring-ink-200/70 transition hover:ring-brand-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                        data-statement={item.month}
                      >
                        <span className="min-w-0 font-semibold text-ink-900">{item.label}</span>
                        <span className="min-w-0 text-sm tabular-nums text-ink-700">
                          {item.range}
                        </span>
                        <span className="grid h-10 w-10 place-items-center justify-self-end rounded-full bg-brand-50 text-brand-600">
                          <Icon name="download" />
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </Section>

              <Section
                id="week"
                title={`${t.week} (${t.weekShort.toLowerCase()} ${view.week.number})`}
              >
                <ul className="space-y-2">
                  {view.week.days.map((day) => {
                    const scale = Math.max(day.owed, day.worked, 1);
                    return (
                      <li
                        key={day.date}
                        className={`rounded-lg px-3 py-2 ${day.today ? "bg-ink-50" : ""}`}
                      >
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                          <span className="font-semibold text-ink-900">
                            {upperFirst(day.weekday)}{" "}
                            <span className="font-normal text-ink-600">{day.dateLabel}</span>
                          </span>
                          <span className="tabular-nums text-ink-700">
                            {formatMinutes(day.worked)}
                            {day.owed > 0 && (
                              <span className="text-ink-600"> / {formatMinutes(day.owed)}</span>
                            )}
                          </span>
                        </div>
                        {(day.absence || day.holiday) && (
                          <p className="mt-0.5 text-sm text-ink-600">
                            {day.absence ?? day.holiday}
                          </p>
                        )}
                        {day.owed > 0 || day.worked > 0 ? (
                          <div
                            aria-hidden="true"
                            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-100"
                          >
                            <div
                              className="h-full rounded-full bg-brand-500"
                              style={{ width: `${Math.min(100, (day.worked / scale) * 100)}%` }}
                            />
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
                <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-ink-200 pt-4 text-sm">
                  <div>
                    <dt className="text-ink-600">{t.worked}</dt>
                    <dd className="font-semibold tabular-nums">
                      {formatMinutes(view.week.worked)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-600">{t.expected}</dt>
                    <dd className="font-semibold tabular-nums">{formatMinutes(view.week.owed)}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-600">{t.balance}</dt>
                    <dd className={`font-semibold tabular-nums ${signedClass(view.week.balance)}`}>
                      {formatMinutes(view.week.balance, true)}
                    </dd>
                  </div>
                </dl>
              </Section>
            </div>

            {/* A day is a card, not a table row: the table was 40em wide and
                a phone showed half of it. */}
            <Section id="history" title={`${t.history}: ${view.month.label}`} flat>
              <nav className="flex flex-wrap gap-2" aria-label={t.history}>
                {view.month.previous && (
                  <Link
                    href={`/medarbejder?maaned=${view.month.previous}#timer`}
                    className={smallButton}
                  >
                    {t.previous}
                  </Link>
                )}
                {view.month.next && (
                  <Link
                    href={`/medarbejder?maaned=${view.month.next}#timer`}
                    className={smallButton}
                  >
                    {t.next}
                  </Link>
                )}
              </nav>
              <dl className={`${CARD} mt-4 grid grid-cols-3 gap-3 p-4 text-sm`}>
                <div>
                  <dt className="text-ink-600">{t.worked}</dt>
                  <dd className="font-semibold tabular-nums">{formatMinutes(view.month.worked)}</dd>
                </div>
                <div>
                  <dt className="text-ink-600">{t.expected}</dt>
                  <dd className="font-semibold tabular-nums">{formatMinutes(view.month.owed)}</dd>
                </div>
                <div>
                  <dt className="text-ink-600">{t.balance}</dt>
                  <dd className={`font-semibold tabular-nums ${signedClass(view.month.balance)}`}>
                    {formatMinutes(view.month.balance, true)}
                  </dd>
                </div>
              </dl>
              {view.month.locked && (
                <p
                  className="mt-4 flex gap-2.5 rounded-lg bg-ink-50 px-3 py-2.5 text-sm text-ink-700 ring-1 ring-ink-200"
                  data-month-locked
                >
                  <Icon name="lock" className="mt-0.5 h-4 w-4 text-ink-700" />
                  {t.monthLocked}
                </p>
              )}
              {view.month.rows.length ? (
                /* By week, newest first: what was planned beside what was
                   clocked, as an after-registration screen shows a day. */
                <div className="mt-4 space-y-5">
                  {[...new Set(view.month.rows.map((row) => isoWeek(row.date)))].map((week) => (
                    <div key={week}>
                      <WeekHeading title={`${t.weekWord} ${week}`} />
                      <ul className="mt-2.5 space-y-2.5">
                        {view.month.rows
                          .filter((row) => isoWeek(row.date) === week)
                          .map((row) => (
                            <li key={row.date} className="flex gap-3" data-history-day={row.date}>
                              <DateBadge
                                weekday={row.weekdayShort}
                                day={row.dayNumber}
                                today={row.date === view.today}
                              />
                              <StripeCard
                                color={row.flags.length ? "amber" : row.absence ? "green" : null}
                                muted={!row.planned && !row.in && !row.flags.length}
                                className="flex-1 text-sm"
                              >
                                <span className="sr-only">{upperFirst(row.label)}. </span>
                                {view.month.locked && (
                                  <span className="absolute end-3 top-2.5 text-ink-600">
                                    <Icon name="lock" className="h-4 w-4" />
                                    <span className="sr-only">{t.lockedDay}</span>
                                  </span>
                                )}
                                <div className="grid grid-cols-2 gap-3 pe-6">
                                  <p data-day-planned>
                                    <span className="block text-xs text-ink-600">
                                      {t.plannedCol}
                                    </span>
                                    <span className="block font-semibold tabular-nums text-ink-900">
                                      {row.planned ?? "–"}
                                    </span>
                                  </p>
                                  <p>
                                    <span className="block text-xs text-ink-600">
                                      {t.clockedCol}
                                    </span>
                                    <span className="block font-semibold tabular-nums text-ink-900">
                                      {row.in ? `${row.in}–${row.out ?? "?"}` : t.clockedNone}
                                    </span>
                                  </p>
                                </div>
                                <p className="mt-1.5 text-xs tabular-nums text-ink-600">
                                  {t.worked} {formatMinutes(row.worked)}
                                  {row.breakMinutes
                                    ? `${t.comma}${t.breaks.toLowerCase()} ${formatMinutes(row.breakMinutes)}`
                                    : ""}
                                  {row.owed
                                    ? `${t.comma}${t.expected.toLowerCase()} ${formatMinutes(row.owed)}`
                                    : ""}
                                  {row.owed || row.balance ? (
                                    <>
                                      {t.comma}
                                      <span className={signedClass(row.balance)}>
                                        {formatMinutes(row.balance, true)}
                                      </span>
                                    </>
                                  ) : null}
                                </p>
                                {(row.absence || row.holiday) && (
                                  <p className="mt-0.5 text-xs text-ink-700">
                                    {row.absence ?? row.holiday}
                                  </p>
                                )}
                                {row.flags.map((flag) => (
                                  <p
                                    key={flag}
                                    className="mt-0.5 text-xs font-semibold text-amber-800"
                                  >
                                    {flag}
                                  </p>
                                ))}
                                {row.corrections.map((item, index) => (
                                  <p key={index} className="mt-0.5 text-xs text-ink-600">
                                    {item.voided ? t.voided : t.corrected}:{" "}
                                    {KIND_LABEL[view.lang][item.kind]} {item.time}
                                    {item.reason ? ` (${item.reason})` : ""}
                                  </p>
                                ))}
                                {/* "Ret" where there is a time to put right: a stamp, a
                                    plan or hours owed; not on a holiday with nothing on it. */}
                                {!view.month.locked &&
                                  (row.fix || row.in || row.planned || row.owed > 0) && (
                                    <button
                                      type="button"
                                      className={`${quietButton} -mb-1.5 -ms-2 min-w-[44px] px-2`}
                                      onClick={() => {
                                        setCorrection({ date: row.date, kind: row.fix ?? "out" });
                                        choose("anmod");
                                        window.setTimeout(
                                          () => document.getElementById("correction-time")?.focus(),
                                          50,
                                        );
                                      }}
                                      aria-label={`${t.fixDay}: ${row.label}`}
                                      data-fix-day={row.date}
                                    >
                                      {row.fix ? t.fixMissing[row.fix] : t.fixDay}
                                    </button>
                                  )}
                              </StripeCard>
                            </li>
                          ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState icon="calendar" text={t.noHistory} />
              )}
            </Section>
          </div>
        </div>

        {/* ---- Anmodninger ---- */}
        <div role="tabpanel" id="panel-anmod" aria-labelledby="tab-anmod" hidden={tab !== "anmod"}>
          <div className="mb-5">
            <PendingOverview view={view} onGo={(next) => choose(next)} />
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2">
            <div className="min-w-0 space-y-5">
              <AbsenceSection view={view} />
            </div>
            <div className="min-w-0 space-y-5">
              <CorrectionSection
                key={correction ? `${correction.date}:${correction.kind}` : "blank"}
                view={view}
                preset={correction}
              />
            </div>
          </div>
        </div>

        {/* ---- Beskeder ---- */}
        <div
          role="tabpanel"
          id="panel-beskeder"
          aria-labelledby="tab-beskeder"
          hidden={tab !== "beskeder"}
        >
          <Segments
            label={t.segLabel}
            value={messagesView}
            onChange={setMessagesView}
            options={[
              { value: "leader", label: t.segLeader, count: view.unread },
              { value: "news", label: t.segNews, count: newsSeen ? 0 : view.newsUnread },
            ]}
          />
          {messagesView === "news" ? (
            <NewsView lang={view.lang} news={view.news} />
          ) : (
            <MessagesSection view={view} />
          )}
        </div>

        {/* ---- Mangler og fejl ---- */}
        <div
          role="region"
          id="panel-mangler"
          aria-label={t.tabs.mangler}
          hidden={tab !== "mangler"}
        >
          <ReportsView lang={view.lang} reports={view.reports} />
        </div>

        {/* ---- Din afdeling (a department's leader only) ---- */}
        {view.leader && (
          <div role="region" id="panel-leder" aria-label={t.tabs.leder} hidden={tab !== "leder"}>
            <LeaderPanel lang={view.lang} leader={view.leader} active={tab === "leder"} />
          </div>
        )}

        {/* ---- Kolleger ---- */}
        <div
          role="region"
          id="panel-kolleger"
          aria-label={t.tabs.kolleger}
          hidden={tab !== "kolleger"}
        >
          <ColleaguesView view={view} />
        </div>

        {/* ---- Hjælp ---- */}
        <div role="region" id="panel-hjaelp" aria-label={t.tabs.hjaelp} hidden={tab !== "hjaelp"}>
          <Section id="help" title={t.helpTitle}>
            {/* A question a reader would type is a heading (CLAUDE.md). */}
            <div className="divide-y divide-ink-200" data-help>
              {t.help.map((item) => (
                <details key={item.q} className="group py-1">
                  <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
                    <h3 className="text-[15px] font-semibold text-ink-900">{item.q}</h3>
                    <Icon
                      name="chevron"
                      className="h-5 w-5 text-brand-600 transition-transform group-open:rotate-90"
                    />
                  </summary>
                  <p className="pb-3 text-sm leading-[1.6] text-ink-700">{item.a}</p>
                </details>
              ))}
            </div>
          </Section>
        </div>

        {/* ---- Mig ---- */}
        <div role="region" id="panel-mig" aria-label={t.meOpen} hidden={tab !== "mig"}>
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2">
            <div className="min-w-0 space-y-5">
              <Section id="me" title={t.meTitle}>
                {/* The person first, as a staff app's profile opens. */}
                <div className="mb-4 flex items-center gap-4">
                  <Initials name={view.name} size="lg" me />
                  <span className="min-w-0">
                    <span className="block font-display text-lg font-extrabold text-ink-900">
                      {view.name}
                    </span>
                    {view.department && (
                      <span className="block text-sm text-ink-600">{view.department}</span>
                    )}
                  </span>
                </div>
                {/* What the panel holds, as a staff app's "my data" lists it:
                    a label over its value. Read only: the manager keeps it. */}
                <dl className="grid gap-x-6 gap-y-3.5 sm:grid-cols-2" data-profile>
                  {(
                    [
                      ["number", t.numberLabel, String(view.number)],
                      ["username", t.username, view.username],
                      ["title", t.profileTitle, view.profile.title],
                      ["employment", t.profileEmployment, view.profile.employment],
                      ["started", t.profileStarted, view.profile.started],
                      ["email", t.profileEmail, view.profile.email ?? t.profileNone],
                      ["phone", t.profilePhone, view.profile.phone],
                      ["emergency", t.profileEmergency, view.profile.emergency],
                    ] as const
                  )
                    .filter(([, , value]) => value)
                    .map(([key, label, value]) => (
                      <div key={key} className="min-w-0" data-profile-row={key}>
                        <dt className="text-[13px] font-medium text-ink-600">{label}</dt>
                        <dd
                          className={`mt-0.5 break-words text-[15px] font-semibold ${
                            key === "email" && !view.profile.email
                              ? "font-medium text-ink-600"
                              : "text-ink-900"
                          } ${key === "number" || key === "phone" ? "tabular-nums" : ""}`}
                        >
                          {/* A phone number keeps its order: inside a Persian
                              line "+45 20 30 40 50" was drawn "50 40 30 20 45+"
                              (19 December 2026). */}
                          {key === "phone" ? <bdi dir="ltr">{value}</bdi> : value}
                        </dd>
                      </div>
                    ))}
                </dl>
                {view.profile.phone && (
                  <PhoneShare lang={view.lang} shared={view.profile.phoneShared} />
                )}
                <p className="mt-4 border-t border-ink-200 pt-3 text-sm text-ink-700">
                  {t.profileWrong}{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMessagesView("leader");
                      choose("beskeder");
                    }}
                    className="inline-flex min-h-[44px] items-center font-semibold text-brand-700 underline decoration-brand-300 underline-offset-4 hover:text-brand-900"
                    data-profile-write
                  >
                    {t.profileWrite}
                  </button>
                </p>
                <button
                  type="button"
                  className={`${smallButton} mt-2`}
                  onClick={logout}
                  data-logout
                >
                  {t.logout}
                </button>
              </Section>

              {view.pushKey && (
                <Section id="push" title={t.pushTitle} lead={t.pushLead}>
                  <PushSwitch lang={view.lang} publicKey={view.pushKey} />
                </Section>
              )}

              <InstallApp
                lang={view.lang}
                name={t.title}
                tone="light"
                frame={(control) => (
                  <Section id="install" title={t.installTitle} lead={t.installLead}>
                    {control}
                  </Section>
                )}
              />

              <Section id="data" title={t.dataTitle} lead={t.dataLead}>
                <a
                  href="/api/medarbejder/data"
                  download
                  className="flex min-h-[56px] items-center justify-between gap-3 rounded-xl bg-ink-50 px-4 py-2 ring-1 ring-ink-200 transition-colors hover:bg-ink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  data-my-data
                >
                  <span className="font-semibold text-ink-900">{t.dataButton}</span>
                  <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-brand-50 text-brand-700">
                    <Icon name="download" />
                  </span>
                </a>
              </Section>
            </div>
            <div className="min-w-0 space-y-5">
              <PinSection lang={view.lang} />
              <Section id="privacy" title={t.privacyTitle}>
                <div className="space-y-2.5 text-sm leading-[1.6] text-ink-600">
                  {t.privacy.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </div>
              </Section>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

/*
 * Why the clock event departs from the plan. Shared with the office tablet:
 * two ready answers as big buttons, a third that opens a field, and back.
 */
export function ReasonSheet({
  lang,
  ask,
  busy,
  otherOpen,
  otherText,
  onOther,
  onOtherText,
  onChoose,
  onBack,
}: {
  lang: StaffLang;
  ask: { deviation: Deviation; minutes: number };
  busy: boolean;
  otherOpen: boolean;
  otherText: string;
  onOther: () => void;
  onOtherText: (value: string) => void;
  onChoose: (code: ReasonCode) => void;
  onBack: () => void;
}) {
  const copy = REASON_TEXT[lang][ask.deviation];
  const other = REASON_OTHER[lang];
  const first: ReasonCode = ask.deviation === "overtime" ? "extra" : "sorry";
  const reasonButton = `${secondaryButton} min-h-[56px] w-full justify-start text-start`;
  return (
    <div
      role="group"
      aria-labelledby="reason-title"
      className="mt-5 rounded-xl border border-amber-200 bg-amber-400/[0.07] p-4"
      data-reason-sheet={ask.deviation}
    >
      <p
        id="reason-title"
        className="font-display text-lg font-extrabold tracking-tight text-ink-900"
      >
        {copy.title.replace("{m}", minutesInWords(ask.minutes, lang))}
      </p>
      <p className="mt-1 text-sm text-ink-700">{copy.lead}</p>
      <div className="mt-3 grid gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => onChoose(first)}
          className={reasonButton}
          data-reason={first}
        >
          {copy[first]}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onChoose("agreed")}
          className={reasonButton}
          data-reason="agreed"
        >
          {copy.agreed}
        </button>
        {otherOpen ? (
          <div className="grid gap-2 rounded-lg bg-ink-50 p-3">
            <label htmlFor="reason-other" className={fieldLabel}>
              {other.field}
            </label>
            <textarea
              id="reason-other"
              autoFocus
              value={otherText}
              maxLength={200}
              rows={2}
              onChange={(event) => onOtherText(event.target.value)}
              className={`${field} min-h-[72px] py-2.5`}
            />
            <button
              type="button"
              disabled={busy || !otherText.trim()}
              onClick={() => onChoose("other")}
              className={primaryButton}
              data-reason="other"
            >
              {other.send}
            </button>
          </div>
        ) : (
          <button type="button" onClick={onOther} className={reasonButton} data-reason-other>
            {other.label}
          </button>
        )}
        <button type="button" onClick={onBack} className={quietButton}>
          {other.back}
        </button>
      </div>
    </div>
  );
}

/** 12,5 in Danish, 12.5 in English, ۱۲٫۵ in Persian. */
const decimal = (value: number, lang: StaffLang) =>
  new Intl.NumberFormat(STAFF_LOCALE[lang], { maximumFractionDigits: 2 }).format(value);

function CorrectionSection({
  view,
  preset,
}: {
  view: StaffView;
  preset: { date: string; kind: EventKind } | null;
}) {
  const t = STAFF_COPY[view.lang];
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const today = view.today;
  return (
    <>
      <Section id="correction" title={t.correctionTitle} lead={t.correctionLead}>
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={async (event) => {
            event.preventDefault();
            const formElement = event.currentTarget;
            const form = new FormData(formElement);
            setBusy(true);
            setMessage(null);
            const { status, data } = await post("/api/medarbejder/request", {
              date: String(form.get("date") ?? ""),
              kind: String(form.get("kind") ?? ""),
              time: String(form.get("time") ?? ""),
              reason: String(form.get("reason") ?? ""),
            });
            setBusy(false);
            if (status === 401) return router.refresh();
            if (data.ok) {
              formElement.reset();
              setMessage(t.correctionSent);
              return router.refresh();
            }
            setMessage(t.requestProblem[String(data.reason)] ?? t.error);
          }}
        >
          <div>
            <label htmlFor="correction-date" className={fieldLabel}>
              {t.correctionDate}
            </label>
            <input
              id="correction-date"
              name="date"
              type="date"
              required
              max={today}
              defaultValue={preset?.date ?? today}
              className={`${field} mt-1.5`}
            />
          </div>
          <div>
            <label htmlFor="correction-kind" className={fieldLabel}>
              {t.correctionWhat}
            </label>
            <select
              id="correction-kind"
              name="kind"
              required
              defaultValue={preset?.kind ?? "out"}
              className={`${field} mt-1.5`}
            >
              {(["in", "out", "break_start", "break_end"] as const).map((kind) => (
                <option key={kind} value={kind}>
                  {KIND_LABEL[view.lang][kind]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="correction-time" className={fieldLabel}>
              {t.correctionTime}
            </label>
            <input
              id="correction-time"
              name="time"
              type="time"
              required
              className={`${field} mt-1.5`}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="correction-reason" className={fieldLabel}>
              {t.correctionReason}
            </label>
            <input
              id="correction-reason"
              name="reason"
              required
              maxLength={300}
              className={`${field} mt-1.5`}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <button type="submit" disabled={busy} className={primaryButton}>
              {t.correctionSend}
            </button>
            <p aria-live="polite" className="text-sm text-ink-900" data-correction-message>
              {message}
            </p>
          </div>
        </form>
      </Section>

      <Section id="requests" title={t.requestsTitle}>
        {view.requests.length ? (
          <ul className="space-y-2">
            {view.requests.map((item) => (
              <li key={item.id} data-request={item.status}>
                <StripeCard
                  color={
                    item.status === "approved"
                      ? "green"
                      : item.status === "requested"
                        ? "amber"
                        : null
                  }
                  muted={item.status === "rejected"}
                  className="flex flex-wrap items-start justify-between gap-2 text-sm"
                >
                  <span className="min-w-0">
                    <span className="font-semibold text-ink-900">
                      {item.what} {item.when}
                    </span>
                    <span className="block text-ink-600">{item.reason}</span>
                    {item.decisionNote && (
                      <span className="block text-ink-600">{item.decisionNote}</span>
                    )}
                  </span>
                  <span className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        item.status === "approved"
                          ? "bg-emerald-50 text-emerald-700"
                          : item.status === "rejected"
                            ? "bg-ink-100 text-ink-600"
                            : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {STATUS_LABEL[view.lang][item.status]}
                    </span>
                    {item.status === "requested" && (
                      <button
                        type="button"
                        className={quietButton}
                        onClick={async () => {
                          await post("/api/medarbejder/request", { cancel: item.id });
                          router.refresh();
                        }}
                      >
                        {t.cancel}
                      </button>
                    )}
                  </span>
                </StripeCard>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon="inbox" text={t.requestsNone} />
        )}
      </Section>
    </>
  );
}

function MessagesSection({ view }: { view: StaffView }) {
  const t = STAFF_COPY[view.lang];
  const router = useRouter();
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [view.messages.length]);
  return (
    <Section id="messages" title={t.messagesTitle} lead={t.messagesLead}>
      {view.messages.length ? (
        <ol className="space-y-3" data-thread>
          {view.messages.map((item) => {
            const mine = item.sender === "staff";
            return (
              <li key={item.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-[1.55] ${
                    mine
                      ? "rounded-ee-md bg-brand-600 text-white"
                      : "rounded-es-md border border-ink-200 bg-ink-50 text-ink-900"
                  }`}
                  data-message={item.sender}
                >
                  <p className="whitespace-pre-wrap break-words">{item.body}</p>
                  <p className={`mt-1 text-xs ${mine ? "text-white/80" : "text-ink-600"}`}>
                    {mine ? t.messageYou : t.messageManager}, {item.when}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="text-sm text-ink-600">{t.messagesNone}</p>
      )}
      <div ref={end} />
      <form
        className="mt-5 grid gap-2"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!text.trim()) return;
          setBusy(true);
          setProblem(null);
          const { status, data } = await post("/api/medarbejder/message", { body: text });
          setBusy(false);
          if (status === 401) return router.refresh();
          if (data.ok) {
            setText("");
            return router.refresh();
          }
          setProblem(t.messageProblem[String(data.reason)] ?? t.error);
        }}
      >
        <label htmlFor="message-body" className={fieldLabel}>
          {t.messageLabel}
        </label>
        <textarea
          id="message-body"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={2000}
          rows={3}
          placeholder={t.messagePlaceholder}
          className={`${field} min-h-[96px] py-2.5`}
        />
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy || !text.trim()} className={primaryButton}>
            {t.messageSend}
          </button>
          <p aria-live="polite" className="text-sm text-amber-800">
            {problem}
          </p>
        </div>
      </form>
    </Section>
  );
}

function AbsenceSection({ view }: { view: StaffView }) {
  const t = STAFF_COPY[view.lang];
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  /* First tap the first day, then the last; a tap before the first, or a
     third tap, starts again. */
  const pick = (date: string) => {
    if (!from || to || date < from) {
      setFrom(date);
      setTo("");
    } else {
      setTo(date);
    }
  };

  return (
    <Section id="absence" title={t.absence} lead={t.absenceLead}>
      <p className="mb-3 text-sm text-ink-700">{t.calLead}</p>
      <LeaveCalendar
        lang={view.lang}
        months={view.leaveCalendar}
        today={view.today}
        from={from}
        to={to}
        onPick={pick}
      />
      {from && (
        <p aria-live="polite" className="mt-2 text-sm text-ink-700" data-calendar-picked>
          {t.calPicked.replace(
            "{range}",
            to && to !== from
              ? `${shortDate(from, view.lang)}–${shortDate(to, view.lang)}`
              : shortDate(from, view.lang),
          )}
        </p>
      )}
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          const formElement = event.currentTarget;
          const form = new FormData(formElement);
          const from = String(form.get("from") ?? "");
          setBusy(true);
          setMessage(null);
          const { status, data } = await post("/api/medarbejder/absence", {
            kind: form.get("kind"),
            from,
            to: String(form.get("to") || from),
            halfDay: form.get("half") === "on",
            note: String(form.get("note") ?? ""),
          });
          setBusy(false);
          if (status === 401) return router.refresh();
          if (data.ok) {
            formElement.reset();
            setFrom("");
            setTo("");
            setMessage(t.saved);
            return router.refresh();
          }
          setMessage(t.absenceProblem[String(data.reason)] ?? t.error);
        }}
        className="mt-4 grid gap-3 sm:grid-cols-2"
      >
        <div className="sm:col-span-2">
          <label htmlFor="absence-kind" className={fieldLabel}>
            {t.kind}
          </label>
          <select id="absence-kind" name="kind" required className={`${field} mt-1.5`}>
            {ABSENCE_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {ABSENCE_LABEL[view.lang][kind]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="absence-from" className={fieldLabel}>
            {t.from}
          </label>
          <input
            id="absence-from"
            name="from"
            type="date"
            required
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            className={`${field} mt-1.5`}
          />
        </div>
        <div>
          <label htmlFor="absence-to" className={fieldLabel}>
            {t.to}
          </label>
          <input
            id="absence-to"
            name="to"
            type="date"
            value={to}
            min={from || undefined}
            onChange={(event) => setTo(event.target.value)}
            className={`${field} mt-1.5`}
          />
        </div>
        <label className="flex min-h-[44px] items-center gap-3 text-sm text-ink-900 sm:col-span-2">
          <input
            type="checkbox"
            name="half"
            className="relative h-7 w-12 flex-none cursor-pointer appearance-none rounded-full bg-ink-300 transition-colors before:absolute before:start-0.5 before:top-0.5 before:h-6 before:w-6 before:rounded-full before:bg-white before:shadow before:transition-transform checked:bg-emerald-500 checked:before:translate-x-5 rtl:checked:before:-translate-x-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          />
          {t.halfDay}
        </label>
        <div className="sm:col-span-2">
          <label htmlFor="absence-note" className={fieldLabel}>
            {t.absenceNote}
          </label>
          <input id="absence-note" name="note" maxLength={500} className={`${field} mt-1.5`} />
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="submit" disabled={busy} className={primaryButton}>
            {t.send}
          </button>
          <p aria-live="polite" className="text-sm text-ink-900">
            {message}
          </p>
        </div>
      </form>

      {view.absences.length ? (
        <ul className="mt-5 space-y-2 border-t border-ink-200 pt-4">
          {view.absences.map((item) => (
            <li key={item.id}>
              <StripeCard
                color={
                  item.status === "approved"
                    ? item.kind === "syg" || item.kind === "barn_syg"
                      ? "rose"
                      : "green"
                    : item.status === "requested"
                      ? "amber"
                      : null
                }
                muted={item.status === "rejected"}
                className="flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <span>
                  <span className="font-semibold text-ink-900">{item.label}</span>{" "}
                  <span className="text-ink-600">
                    {item.range}
                    {item.halfDay ? ` (${t.halfDay.toLowerCase()})` : ""}
                  </span>
                  {item.decisionNote && (
                    <span className="block text-ink-600">{item.decisionNote}</span>
                  )}
                </span>
                <span className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      item.status === "approved"
                        ? "bg-emerald-50 text-emerald-700"
                        : item.status === "rejected"
                          ? "bg-ink-100 text-ink-600"
                          : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {STATUS_LABEL[view.lang][item.status]}
                  </span>
                  {item.status === "requested" && (
                    <button
                      type="button"
                      className={quietButton}
                      onClick={async () => {
                        await post("/api/medarbejder/absence", { cancel: item.id });
                        router.refresh();
                      }}
                    >
                      {t.cancel}
                    </button>
                  )}
                </span>
              </StripeCard>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-5 border-t border-ink-200 pt-4 text-sm text-ink-600">{t.noAbsence}</p>
      )}
    </Section>
  );
}

function PinSection({ lang }: { lang: StaffLang }) {
  const t = STAFF_COPY[lang];
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  return (
    <Section id="pin" title={t.pinTitle} lead={t.pinLead}>
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={async (event) => {
          event.preventDefault();
          const formElement = event.currentTarget;
          const form = new FormData(formElement);
          const { status, data } = await post("/api/medarbejder/pin", {
            current: String(form.get("current") ?? ""),
            next: String(form.get("next") ?? ""),
          });
          if (data.ok) {
            formElement.reset();
            setMessage(t.pinSaved);
            return router.refresh();
          }
          if (status === 401 && data.reason === "session") return router.refresh();
          setMessage(
            data.reason === "weak" ? t.pinWeak : status === 429 ? t.loginLocked : t.pinWrong,
          );
        }}
      >
        <div>
          <label htmlFor="pin-current" className={fieldLabel}>
            {t.currentPin}
          </label>
          <input
            id="pin-current"
            name="current"
            type="password"
            inputMode="numeric"
            pattern="[0-9۰-۹٠-٩]{6}"
            autoComplete="current-password"
            required
            minLength={6}
            maxLength={6}
            className={`${field} mt-1.5 tracking-[0.3em]`}
          />
        </div>
        <div>
          <label htmlFor="pin-next" className={fieldLabel}>
            {t.newPin}
          </label>
          <input
            id="pin-next"
            name="next"
            type="password"
            inputMode="numeric"
            pattern="[0-9۰-۹٠-٩]{6}"
            autoComplete="new-password"
            required
            minLength={6}
            maxLength={6}
            className={`${field} mt-1.5 tracking-[0.3em]`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="submit" className={primaryButton}>
            {t.pinTitle}
          </button>
          <p aria-live="polite" className="text-sm text-ink-900">
            {message}
          </p>
        </div>
      </form>
    </Section>
  );
}

/* Two or three parts of one tab, as a row of pressed and unpressed pills. */
function Segments<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; count?: number }[];
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="mb-5 grid gap-1 rounded-full bg-white p-1 shadow-[0_1px_2px_rgba(11,20,38,0.05),0_6px_16px_-12px_rgba(11,20,38,0.3)] ring-1 ring-ink-200/70"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`inline-flex min-h-[44px] min-w-0 items-center justify-center gap-1.5 rounded-full px-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
            value === option.value
              ? "bg-brand-600 text-white shadow-[0_4px_12px_-6px_rgba(30,64,255,0.8)]"
              : "text-ink-700 hover:bg-ink-50 hover:text-ink-900"
          }`}
          data-segment={option.value}
        >
          <span className="truncate">{option.label}</span>
          {option.count ? (
            <span
              className={`grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-xs tabular-nums ${
                value === option.value ? "bg-white/25 text-white" : "bg-rose-500 text-white"
              }`}
            >
              {option.count}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}
