"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import LeaderCrown from "@/components/admin/LeaderCrown";
import { REPORT_KIND_LABEL, STAFF_COPY, type StaffLang } from "@/lib/staff-copy";
import type { LeaderRights } from "@/lib/staff-rights";
import { LeaderHours, LeaderNews, LeaderPlanView } from "./LeaderTools";
import { REPORT_KINDS, type ReportKind, type ReportStatus } from "@/lib/staff-time";
import { CARD, EmptyState, Icon, Initials, Section } from "./look";
import { field, fieldLabel, post, primaryButton, secondaryButton, smallButton } from "./ui";

/*
 * What the owner asked for on 1 December 2026, on the employee's phone:
 * a colleague's number one tap from a call, shortages and faults reported
 * straight to the leader, and, for an employee who leads a department, the
 * department itself: who is in today, what waits for an answer, and what is
 * short or broken. The server decides who may see and do each of these
 * (lib/staff-db.ts); these screens only show what it sent.
 */

export type ReportItem = {
  id: string;
  kind: ReportKind;
  kindLabel: string;
  body: string;
  status: ReportStatus;
  statusLabel: string;
  reply: string | null;
  when: string;
};

export type LeaderData = {
  /** "Butik og Lager": the departments led, as a sentence. */
  departments: string;
  departmentList: { id: string; name: string }[];
  /** What the panel lets this leader do; each part shows only with its right. */
  rights: LeaderRights;
  hours:
    | {
        id: string;
        name: string;
        week: { worked: number; expected: number };
        month: { worked: number; expected: number };
      }[]
    | null;
  news: { id: string; title: string; when: string }[] | null;
  team: {
    id: string;
    name: string;
    department: string | null;
    phone: string | null;
    /** Their task on today's shift: "Kasse". */
    task: string | null;
    status: {
      kind: "in" | "break" | "off" | "missing" | "later" | "out" | "none";
      text: string;
    };
  }[];
  waiting: {
    kind: "absence" | "request" | "open";
    id: string;
    name: string;
    title: string;
    detail: string;
    note: string | null;
  }[];
  reports: (ReportItem & { name: string; department: string | null })[];
  closed: (ReportItem & { name: string; department: string | null })[];
  /** What waits for the leader: requests, and reports nobody has taken. */
  count: number;
};

export type TodayTeamData = {
  /** The employee's own planned shift today, with its task. */
  mine: { time: string; task: string | null } | null;
  /** Everyone else on the plan today: their department first, by start. */
  crew: {
    id: string;
    name: string;
    time: string;
    task: string | null;
    phone: string | null;
    own: boolean;
    /** Leads a department: a crown beside the name. */
    leader: boolean;
    state: "now" | "later" | "done";
  }[];
};

/** "tel:" with the digits and a leading plus only: a number typed with spaces still dials. */
const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

/** A round call button beside a person, its name said for a screen reader. */
export function CallLink({ lang, name, phone }: { lang: StaffLang; name: string; phone: string }) {
  const t = STAFF_COPY[lang];
  return (
    <a
      href={telHref(phone)}
      aria-label={`${t.colleagueCall} ${name}${t.comma}${phone}`}
      className="grid h-11 w-11 flex-none place-items-center rounded-full bg-brand-50 text-brand-700 ring-1 ring-brand-100 transition-colors hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      data-call={name}
    >
      <Icon name="phone" />
    </a>
  );
}

const statusChip: Record<ReportStatus, string> = {
  new: "bg-ink-100 text-ink-700",
  working: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  done: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
};

function StatusChip({ status, label }: { status: ReportStatus; label: string }) {
  return (
    <span
      className={`inline-flex flex-none items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusChip[status]}`}
      data-report-status={status}
    >
      {label}
    </span>
  );
}

/** Under Mig: whether colleagues see the employee's number. Shown only when there is one. */
export function PhoneShare({ lang, shared }: { lang: StaffLang; shared: boolean }) {
  const t = STAFF_COPY[lang];
  const router = useRouter();
  const [on, setOn] = useState(shared);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(false);

  async function change(next: boolean) {
    setBusy(true);
    setProblem(false);
    setOn(next);
    const { status } = await post("/api/medarbejder/profil", { op: "phone", shared: next });
    setBusy(false);
    if (status === 401) return window.location.reload();
    if (status !== 200) {
      setOn(!next);
      setProblem(true);
      return;
    }
    router.refresh();
  }

  return (
    <div className="mt-4 border-t border-ink-200 pt-3" data-phone-share={on ? "on" : "off"}>
      <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4">
        <span className="text-[15px] font-semibold text-ink-900">{t.phoneShareLabel}</span>
        <input
          type="checkbox"
          role="switch"
          checked={on}
          disabled={busy}
          onChange={(event) => change(event.target.checked)}
          className="peer sr-only"
          data-phone-share-switch
        />
        <span
          aria-hidden="true"
          className="relative h-7 w-12 flex-none rounded-full bg-ink-300 transition-colors after:absolute after:start-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-brand-600 peer-checked:after:translate-x-5 rtl:peer-checked:after:-translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 peer-focus-visible:ring-offset-2"
        />
      </label>
      <p className="text-sm text-ink-600">{on ? t.phoneShareOn : t.phoneShareOff}</p>
      <p aria-live="polite" className="text-sm text-amber-800">
        {problem ? t.phoneShareProblem : ""}
      </p>
    </div>
  );
}

/** Mangler og fejl: the form to the leader, and the employee's own reports with where they stand. */
export function ReportsView({ lang, reports }: { lang: StaffLang; reports: ReportItem[] }) {
  const t = STAFF_COPY[lang];
  const router = useRouter();
  const [kind, setKind] = useState<ReportKind | null>(null);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!kind) return setMessage({ ok: false, text: t.reportProblem.kind });
    if (!body.trim()) return setMessage({ ok: false, text: t.reportProblem.body });
    setBusy(true);
    setMessage(null);
    const { status, data } = await post("/api/medarbejder/mangler", { kind, body });
    setBusy(false);
    if (status === 401) return window.location.reload();
    if (status !== 200) {
      const reason = String(data.reason ?? "") as keyof typeof t.reportProblem;
      return setMessage({ ok: false, text: t.reportProblem[reason] ?? t.reportProblem.other });
    }
    setKind(null);
    setBody("");
    setMessage({ ok: true, text: t.reportSent });
    router.refresh();
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2">
      <Section id="report" title={t.reportTitle} lead={t.reportLead}>
        <form onSubmit={send} className="space-y-4" data-report-form>
          <fieldset>
            <legend className={fieldLabel}>{t.reportKindLabel}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {REPORT_KINDS.map((value) => (
                <label key={value} className="cursor-pointer">
                  <input
                    type="radio"
                    name="report-kind"
                    value={value}
                    checked={kind === value}
                    onChange={() => setKind(value)}
                    className="peer sr-only"
                    data-report-kind={value}
                  />
                  <span className="inline-flex min-h-[44px] items-center rounded-full bg-white px-4 text-sm font-semibold text-ink-800 ring-1 ring-ink-200 transition-colors hover:bg-ink-50 peer-checked:bg-brand-600 peer-checked:text-white peer-checked:ring-brand-600 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 peer-focus-visible:ring-offset-2">
                    {REPORT_KIND_LABEL[lang][value]}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="report-body" className={fieldLabel}>
              {t.reportBodyLabel}
            </label>
            <textarea
              id="report-body"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              maxLength={500}
              rows={3}
              placeholder={t.reportPlaceholder}
              className={`${field} mt-1.5 min-h-[96px] py-3`}
              data-report-body
            />
          </div>
          <button type="submit" disabled={busy} className={primaryButton} data-report-send>
            {t.reportSend}
          </button>
          <p
            aria-live="polite"
            className={`text-sm ${message?.ok ? "text-emerald-800" : "text-amber-800"}`}
            data-report-message
          >
            {message?.text}
          </p>
        </form>
      </Section>

      <Section id="reports" title={t.reportsMine}>
        {reports.length === 0 ? (
          <EmptyState icon="tool" text={t.reportsNone} />
        ) : (
          <ul className="space-y-2.5">
            {reports.map((item) => (
              <li
                key={item.id}
                className="rounded-2xl bg-white p-4 ring-1 ring-ink-200/70"
                data-report={item.status}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="text-sm font-semibold text-ink-700">{item.kindLabel}</span>
                  <StatusChip status={item.status} label={item.statusLabel} />
                </div>
                <p className="mt-1 whitespace-pre-line break-words text-[15px] text-ink-900">
                  {item.body}
                </p>
                <p className="mt-1 text-xs tabular-nums text-ink-600">{item.when}</p>
                {item.reply && (
                  <p className="mt-2 rounded-lg bg-brand-50 px-3 py-2 text-sm text-ink-800">
                    <span className="font-semibold">{t.reportReply}:</span> {item.reply}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

const crewDot: Record<TodayTeamData["crew"][number]["state"], string> = {
  now: "bg-emerald-500",
  later: "bg-brand-500",
  done: "bg-ink-300",
};

/*
 * På arbejde i dag (1 December 2026, the owner: an employee sees who works
 * with them today, and beside each name what they do, one at the till,
 * another on something else). The employee's own task first, as large as
 * a heading; then the team, each with time, task and a tap to call.
 */
export function TodayTeam({
  lang,
  team,
  onRelease,
}: {
  lang: StaffLang;
  team: TodayTeamData;
  /** Today's shift can still be given away: opens its details on Vagter. */
  onRelease?: () => void;
}) {
  const t = STAFF_COPY[lang];
  return (
    <Section id="today-team" title={t.todayTeamTitle}>
      {team.mine && (
        <div
          className="mb-4 rounded-2xl bg-brand-50 px-4 py-3 ring-1 ring-brand-100"
          data-today-mine
        >
          <span className="block text-sm font-semibold text-brand-800">
            {team.mine.task ? t.todayMine : t.todayMineNone}
          </span>
          <span className="mt-0.5 flex flex-wrap items-baseline gap-x-3">
            {team.mine.task && (
              <span className="font-display text-2xl font-extrabold tracking-tight text-ink-900">
                {team.mine.task}
              </span>
            )}
            <span className="text-[15px] font-semibold tabular-nums text-ink-700">
              {team.mine.time}
            </span>
          </span>
          {onRelease && (
            <button
              type="button"
              onClick={onRelease}
              className="-ms-1 mt-1 inline-flex min-h-[44px] items-center gap-2 rounded-full px-1 text-sm font-semibold text-brand-800 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              data-today-release
            >
              <Icon name="release" className="h-4 w-4" />
              {t.sheetReleaseToday}
            </button>
          )}
        </div>
      )}
      {team.crew.length === 0 ? (
        <p className="text-sm text-ink-600">{t.todayTeamNone}</p>
      ) : (
        <ul className="grid gap-2" data-today-crew>
          {team.crew.map((person) => (
            <li
              key={person.id}
              className="flex min-h-[60px] items-center gap-3 rounded-2xl bg-white px-3 py-2 ring-1 ring-ink-200/70"
              data-today-person={person.name}
            >
              <Initials name={person.name} />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-ink-900">
                    {person.name}
                    {person.leader && (
                      <LeaderCrown className="text-amber-600" label={t.crownLabel} />
                    )}
                  </span>
                  {person.task && (
                    <span
                      className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-800"
                      data-today-task
                    >
                      {person.task}
                    </span>
                  )}
                </span>
                <span className="flex items-center gap-1.5 text-sm tabular-nums text-ink-600">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 flex-none rounded-full ${crewDot[person.state]}`}
                  />
                  {person.time}
                  <span className="sr-only">, {t.todayStates[person.state]}</span>
                </span>
              </span>
              {person.phone && <CallLink lang={lang} name={person.name} phone={person.phone} />}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

const teamDot: Record<LeaderData["team"][number]["status"]["kind"], string> = {
  in: "bg-emerald-500",
  break: "bg-amber-400",
  off: "bg-ink-300",
  missing: "bg-rose-500",
  later: "bg-brand-500",
  out: "bg-ink-300",
  none: "bg-ink-200",
};

/** One answer from a leader: approve or turn down, a report taken or done. */
async function answer(
  body: Record<string, unknown>,
): Promise<"ok" | "session" | "locked" | "problem"> {
  const { status, data } = await post("/api/medarbejder/leder", body);
  if (status === 200) return "ok";
  if (status === 401) return "session";
  return data.reason === "locked" ? "locked" : "problem";
}

function WaitingItem({ lang, item }: { lang: StaffLang; item: LeaderData["waiting"][number] }) {
  const t = STAFF_COPY[lang];
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function decide(approve: boolean) {
    setBusy(true);
    setProblem(null);
    const result = await answer({ op: item.kind, id: item.id, approve, note });
    setBusy(false);
    if (result === "session") return window.location.reload();
    if (result !== "ok") return setProblem(result === "locked" ? t.leaderLocked : t.leaderProblem);
    router.refresh();
  }

  return (
    <li className="rounded-2xl bg-white p-4 ring-1 ring-ink-200/70" data-leader-waiting={item.kind}>
      <div className="flex items-start gap-3">
        <Initials name={item.name} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink-900">{item.name}</p>
          <p className="text-sm text-ink-700">
            {item.title}, {item.detail}
          </p>
          {item.note && <p className="mt-1 break-words text-sm text-ink-600">{item.note}</p>}
        </div>
      </div>
      {/* A shift is given or not: the answer is the notice, no words with it. */}
      {item.kind !== "open" && (
        <>
          <label htmlFor={`note-${item.id}`} className="sr-only">
            {t.leaderNote}
          </label>
          <input
            id={`note-${item.id}`}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={300}
            placeholder={t.leaderNote}
            className={`${field} mt-3`}
          />
        </>
      )}
      <div className={`${item.kind === "open" ? "mt-3" : "mt-2"} flex flex-wrap gap-2`}>
        <button
          type="button"
          disabled={busy}
          onClick={() => decide(true)}
          className={primaryButton}
          data-leader-approve
        >
          {t.leaderApprove}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => decide(false)}
          className={secondaryButton}
          data-leader-reject
        >
          {t.leaderReject}
        </button>
      </div>
      <p aria-live="polite" className="mt-1 text-sm text-amber-800">
        {problem ?? ""}
      </p>
    </li>
  );
}

function LeaderReport({ lang, item }: { lang: StaffLang; item: LeaderData["reports"][number] }) {
  const t = STAFF_COPY[lang];
  const router = useRouter();
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(false);

  async function move(status: "working" | "done") {
    setBusy(true);
    setProblem(false);
    const result = await answer({ op: "report", id: item.id, status, note: reply });
    setBusy(false);
    if (result === "session") return window.location.reload();
    if (result === "problem") return setProblem(true);
    router.refresh();
  }

  return (
    <li
      className="rounded-2xl bg-white p-4 ring-1 ring-ink-200/70"
      data-leader-report={item.status}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block font-semibold text-ink-900">{item.name}</span>
          <span className="block text-sm text-ink-600">
            {item.kindLabel}
            {item.department ? `${t.comma}${item.department}` : ""}
          </span>
        </span>
        <StatusChip status={item.status} label={item.statusLabel} />
      </div>
      <p className="mt-2 whitespace-pre-line break-words text-[15px] text-ink-900">{item.body}</p>
      <p className="mt-1 text-xs tabular-nums text-ink-600">{item.when}</p>
      {item.reply && (
        <p className="mt-2 rounded-lg bg-brand-50 px-3 py-2 text-sm text-ink-800">
          <span className="font-semibold">{t.reportReply}:</span> {item.reply}
        </p>
      )}
      <label htmlFor={`reply-${item.id}`} className="sr-only">
        {t.leaderReply}
      </label>
      <input
        id={`reply-${item.id}`}
        value={reply}
        onChange={(event) => setReply(event.target.value)}
        maxLength={300}
        placeholder={t.leaderReply}
        className={`${field} mt-3`}
      />
      <div className="mt-2 flex flex-wrap gap-2">
        {item.status === "new" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => move("working")}
            className={secondaryButton}
            data-leader-take
          >
            {t.leaderTake}
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => move("done")}
          className={primaryButton}
          data-leader-done
        >
          {t.leaderDoneButton}
        </button>
      </div>
      <p aria-live="polite" className="mt-1 text-sm text-amber-800">
        {problem ? t.leaderProblem : ""}
      </p>
    </li>
  );
}

/** Din afdeling: for an employee who leads one or more departments, by their rights. */
export function LeaderPanel({
  lang,
  leader,
  active,
}: {
  lang: StaffLang;
  leader: LeaderData;
  /** The screen is open: the plan is fetched then, not with every page. */
  active: boolean;
}) {
  const t = STAFF_COPY[lang];
  const answers = leader.rights.absence || leader.rights.corrections;
  return (
    <div className="space-y-5">
      <p className={`${CARD} px-5 py-4 text-[15px] leading-[1.6] text-ink-700`}>
        {t.leaderLead.replace("{departments}", leader.departments)}
      </p>
      <div
        className={`grid grid-cols-[minmax(0,1fr)] items-start gap-5 ${answers ? "lg:grid-cols-2" : ""}`}
      >
        {answers && (
          <Section id="leader-waiting" title={t.leaderWaiting}>
            {leader.waiting.length === 0 ? (
              <EmptyState icon="inbox" text={t.leaderWaitingNone} />
            ) : (
              <ul className="space-y-2.5">
                {leader.waiting.map((item) => (
                  <WaitingItem key={`${item.kind}-${item.id}`} lang={lang} item={item} />
                ))}
              </ul>
            )}
          </Section>
        )}

        <Section id="leader-today" title={t.leaderToday}>
          {leader.team.length === 0 ? (
            <EmptyState icon="people" text={t.leaderTeamNone} />
          ) : (
            <ul className="space-y-2">
              {leader.team.map((person) => (
                <li
                  key={person.id}
                  className="flex min-h-[60px] items-center gap-3 rounded-2xl bg-white px-3 py-2 ring-1 ring-ink-200/70"
                  data-leader-person={person.status.kind}
                >
                  <Initials name={person.name} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-semibold text-ink-900">{person.name}</span>
                      {person.task && (
                        <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-800">
                          {person.task}
                        </span>
                      )}
                    </span>
                    <span className="flex items-center gap-1.5 text-sm text-ink-600">
                      <span
                        aria-hidden="true"
                        className={`h-2 w-2 flex-none rounded-full ${teamDot[person.status.kind]}`}
                      />
                      <span className={person.status.kind === "missing" ? "text-rose-700" : ""}>
                        {person.status.text}
                      </span>
                    </span>
                  </span>
                  {person.phone && <CallLink lang={lang} name={person.name} phone={person.phone} />}
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      {leader.rights.plan && <LeaderPlanView lang={lang} active={active} />}

      {leader.rights.reports && (
        <Section id="leader-reports" title={t.leaderReports}>
          {leader.reports.length === 0 ? (
            <EmptyState icon="tool" text={t.leaderReportsNone} />
          ) : (
            <ul className="grid gap-2.5 lg:grid-cols-2">
              {leader.reports.map((item) => (
                <LeaderReport key={item.id} lang={lang} item={item} />
              ))}
            </ul>
          )}
          {leader.closed.length > 0 && (
            <details className="mt-4">
              <summary
                className={`${smallButton} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
              >
                {t.leaderClosed} ({leader.closed.length})
              </summary>
              <ul className="mt-3 space-y-2">
                {leader.closed.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-2xl bg-white p-3 text-sm ring-1 ring-ink-200/70"
                  >
                    <span className="font-semibold text-ink-900">{item.name}</span>
                    <span className="text-ink-600">, {item.kindLabel}: </span>
                    <span className="break-words text-ink-800">{item.body}</span>
                    {item.reply && <span className="block text-ink-600">{item.reply}</span>}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </Section>
      )}

      {leader.hours && <LeaderHours lang={lang} rows={leader.hours} />}
      {leader.news && (
        <LeaderNews lang={lang} departments={leader.departmentList} mine={leader.news} />
      )}
    </div>
  );
}
