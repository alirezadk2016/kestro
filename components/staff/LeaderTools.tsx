"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { STAFF_COPY, STAFF_LOCALE, shiftTypeName, type StaffLang } from "@/lib/staff-copy";
import type { LeaderPlan } from "@/lib/staff-db";
import { addDays, formatMinutes, isoWeek } from "@/lib/staff-time";
import { CARD, EmptyState, Icon, Initials, Section } from "./look";
import { field, fieldLabel, post, primaryButton, secondaryButton, smallButton } from "./ui";

/*
 * What a leader may do beyond answering (11 December 2026, the owner: the
 * panel gives each leader the rights they should have): plan the
 * department's coming shifts and send them, write to the department, and
 * see its hours. The server decides who may do each of these and for whom
 * (lib/staff-db.ts, leaderOnly with the right); these screens only show
 * what it sent and say what it answered.
 */

const ENDPOINT = "/api/medarbejder/leder";

const dayLabel = (date: string, lang: StaffLang) =>
  new Intl.DateTimeFormat(STAFF_LOCALE[lang], {
    weekday: "long",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));

const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The team's hours this week and month: worked beside what the plan or contract asked. */
export function LeaderHours({
  lang,
  rows,
}: {
  lang: StaffLang;
  rows: {
    id: string;
    name: string;
    week: { worked: number; expected: number };
    month: { worked: number; expected: number };
  }[];
}) {
  const t = STAFF_COPY[lang];
  return (
    <Section id="leader-hours" title={t.leaderHours} lead={t.leaderHoursLead}>
      {rows.length === 0 ? (
        <EmptyState icon="people" text={t.leaderTeamNone} />
      ) : (
        <ul className="mt-4 grid gap-2">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl bg-white px-3 py-2.5 ring-1 ring-ink-200/70"
              data-leader-hours={row.name}
            >
              <span className="flex min-w-0 flex-1 basis-40 items-center gap-3">
                <Initials name={row.name} />
                <span className="truncate font-semibold text-ink-900">{row.name}</span>
              </span>
              <dl className="grid grid-cols-2 gap-x-5 text-sm">
                <div>
                  <dt className="text-xs text-ink-600">{t.leaderHoursWeek}</dt>
                  <dd className="tabular-nums text-ink-900">
                    {formatMinutes(row.week.worked)}
                    <span className="text-ink-600">
                      {" "}
                      {t.leaderHoursOf} {formatMinutes(row.week.expected)}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-600">{t.leaderHoursMonth}</dt>
                  <dd className="tabular-nums text-ink-900">
                    {formatMinutes(row.month.worked)}
                    <span className="text-ink-600">
                      {" "}
                      {t.leaderHoursOf} {formatMinutes(row.month.expected)}
                    </span>
                  </dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/** A notice to one of the leader's departments, and the leader's own last five. */
export function LeaderNews({
  lang,
  departments,
  mine,
}: {
  lang: StaffLang;
  departments: { id: string; name: string }[];
  mine: { id: string; title: string; when: string }[];
}) {
  const t = STAFF_COPY[lang];
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [department, setDepartment] = useState(departments[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setSaid(null);
    const { status, data } = await post(ENDPOINT, { op: "news", title, body, department });
    setBusy(false);
    if (status === 401) return window.location.reload();
    if (data.ok) {
      setTitle("");
      setBody("");
      setSaid({ ok: true, text: t.leaderNewsSent });
      return router.refresh();
    }
    setSaid({
      ok: false,
      text: data.reason === "too_many" ? t.leaderNewsTooMany : t.leaderProblem,
    });
  }

  async function remove(id: string) {
    const { status } = await post(ENDPOINT, { op: "news_delete", id });
    if (status === 401) return window.location.reload();
    router.refresh();
  }

  return (
    <Section id="leader-news" title={t.leaderNews} lead={t.leaderNewsLead}>
      <form onSubmit={send} className="mt-4 space-y-3" data-leader-news-form>
        {departments.length > 1 && (
          <div>
            <label htmlFor="leader-news-department" className={fieldLabel}>
              {t.leaderNewsDepartment}
            </label>
            <select
              id="leader-news-department"
              value={department}
              onChange={(event) => setDepartment(event.target.value)}
              className={`${field} mt-1`}
            >
              {departments.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label htmlFor="leader-news-headline" className={fieldLabel}>
            {t.leaderNewsTitle}
          </label>
          <input
            id="leader-news-headline"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={120}
            required
            className={`${field} mt-1`}
          />
        </div>
        <div>
          <label htmlFor="leader-news-body" className={fieldLabel}>
            {t.leaderNewsBody}
          </label>
          <textarea
            id="leader-news-body"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={2000}
            required
            rows={4}
            className={`${field} mt-1 py-3`}
          />
        </div>
        <button type="submit" disabled={busy} className={primaryButton}>
          {t.leaderNewsSend}
        </button>
        <p
          aria-live="polite"
          className={`text-sm ${said?.ok ? "text-emerald-800" : "text-amber-800"}`}
        >
          {said?.text ?? ""}
        </p>
      </form>
      {mine.length > 0 && (
        <div className="mt-4 border-t border-ink-200 pt-4">
          <h3 className="text-sm font-semibold text-ink-700">{t.leaderNewsMine}</h3>
          <ul className="mt-2 grid gap-2">
            {mine.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-2xl bg-white px-3 py-2 ring-1 ring-ink-200/70"
                data-leader-news-item
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-ink-900">{item.title}</span>
                  <span className="block text-xs tabular-nums text-ink-600">{item.when}</span>
                </span>
                <button
                  type="button"
                  onClick={() => remove(item.id)}
                  className={smallButton}
                  aria-label={`${t.leaderNewsDelete}: ${item.title}`}
                >
                  {t.leaderNewsDelete}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  );
}

type Target = { staff: LeaderPlan["team"][number]; date: string };

/** The department's coming weeks, planned shift by shift and sent when ready. */
export function LeaderPlanView({ lang, active }: { lang: StaffLang; active: boolean }) {
  const t = STAFF_COPY[lang];
  const router = useRouter();
  const [plan, setPlan] = useState<LeaderPlan | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  const load = useCallback(async (monday = "") => {
    try {
      const response = await fetch(`${ENDPOINT}?uge=${encodeURIComponent(monday)}`, {
        cache: "no-store",
      });
      if (response.status === 401) return window.location.reload();
      const data = (await response.json()) as { ok: boolean; plan?: LeaderPlan };
      if (!data.ok || !data.plan) return setFailed(true);
      setFailed(false);
      setPlan(data.plan);
    } catch {
      setFailed(true);
    }
  }, []);

  /* Asked for when the leader first opens the screen, not with every page. */
  const started = useRef(false);
  useEffect(() => {
    if (!active || started.current) return;
    started.current = true;
    void load();
  }, [active, load]);

  async function act(body: Record<string, unknown>, done?: string) {
    if (!plan) return;
    setBusy(true);
    setSaid(null);
    const { status, data } = await post(ENDPOINT, body);
    setBusy(false);
    if (status === 401) return window.location.reload();
    if (!data.ok) {
      setSaid({
        ok: false,
        text: data.reason === "locked" ? t.leaderLocked : t.leaderPlanProblem,
      });
      return false;
    }
    if (done) setSaid({ ok: true, text: done });
    await load(plan.monday);
    return true;
  }

  function open(next: Target, button: HTMLElement) {
    opener.current = button;
    setTarget(next);
    setSaid(null);
    sheet.current?.showModal();
  }
  function close() {
    sheet.current?.close();
  }

  if (!plan) {
    return (
      <Section id="leader-plan" title={t.leaderPlan} lead={t.leaderPlanLead}>
        <p className="mt-4 text-sm text-ink-600" aria-live="polite">
          {failed ? t.leaderPlanProblem : t.leaderPlanLoading}
        </p>
      </Section>
    );
  }

  const days = Array.from({ length: 7 }, (_, index) => addDays(plan.monday, index));
  const several = plan.departments.length > 1;
  const departmentName = new Map(plan.departments.map((item) => [item.id, item.name]));
  const shiftOf = (staffId: string, date: string) =>
    plan.shifts.find((shift) => shift.staff_id === staffId && shift.date === date) ?? null;
  const awayOf = (staffId: string, date: string) =>
    plan.away.find((item) => item.staff_id === staffId && item.from <= date && item.to >= date) ??
    null;
  const cannotOf = (staffId: string, date: string) =>
    plan.unavailable.filter((item) => item.staff_id === staffId && item.date === date);
  const typeName = (id: string | null) => {
    const name = plan.types.find((type) => type.id === id)?.name;
    return name ? shiftTypeName(name, lang) : null;
  };
  const current = target ? shiftOf(target.staff.id, target.date) : null;

  return (
    <Section id="leader-plan" title={t.leaderPlan} lead={t.leaderPlanLead}>
      <div className="mt-4 flex items-center justify-between gap-2">
        <button
          type="button"
          className={smallButton}
          disabled={busy || plan.monday <= plan.first}
          onClick={() => load(addDays(plan.monday, -7))}
        >
          <span aria-hidden="true">{t.previousWeek}</span>
          <span className="sr-only">{t.previousWeekLabel}</span>
        </button>
        <p className="text-center font-semibold text-ink-900" data-leader-week={plan.monday}>
          {t.weekWord} {isoWeek(plan.monday)}
        </p>
        <button
          type="button"
          className={smallButton}
          disabled={busy || plan.monday >= plan.last}
          onClick={() => load(addDays(plan.monday, 7))}
          data-leader-next-week
        >
          <span aria-hidden="true">{t.nextWeek}</span>
          <span className="sr-only">{t.nextWeekLabel}</span>
        </button>
      </div>

      {plan.locked && (
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <Icon name="lock" className="h-4 w-4" />
          {t.leaderLocked}
        </p>
      )}

      <div
        className={`mt-3 rounded-2xl px-4 py-3 ${plan.pending ? "bg-brand-50 ring-1 ring-brand-400/40" : "bg-ink-50"}`}
        data-leader-pending={plan.pending}
      >
        <p className="text-sm font-semibold text-ink-900">
          {plan.pending === 1
            ? t.leaderPlanPendingOne
            : plan.pending
              ? t.leaderPlanPending.replace("{n}", String(plan.pending))
              : t.leaderPlanNothing}
        </p>
        {plan.pending > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              className={primaryButton}
              onClick={async () => {
                if (await act({ op: "send" }, t.leaderPlanSent)) router.refresh();
              }}
              data-leader-send
            >
              {t.leaderPlanSend}
            </button>
            <button
              type="button"
              disabled={busy}
              className={secondaryButton}
              onClick={() => act({ op: "discard" }, t.leaderPlanDiscarded)}
              data-leader-discard
            >
              {t.leaderPlanDiscard}
            </button>
          </div>
        )}
      </div>
      <p
        aria-live="polite"
        className={`mt-2 min-h-5 text-sm ${said?.ok ? "text-emerald-800" : "text-amber-800"}`}
      >
        {target ? "" : (said?.text ?? "")}
      </p>

      {plan.team.length === 0 ? (
        <EmptyState icon="people" text={t.leaderTeamNone} />
      ) : (
        <div className="mt-2 grid gap-x-5 gap-y-4 lg:grid-cols-2">
          {/* The days still to come (13 December 2026): on a Sunday the week
              opened on six days that had passed and could not be changed. */}
          {days
            .filter((date) => date >= plan.today)
            .map((date) => {
              const past = date < plan.today;
              return (
                <section key={date} aria-labelledby={`lp-${date}`} data-leader-day={date}>
                  <h3
                    id={`lp-${date}`}
                    className={`text-sm font-semibold ${date === plan.today ? "text-brand-700" : "text-ink-700"}`}
                  >
                    {upperFirst(dayLabel(date, lang))}
                    {date === plan.today ? `${t.comma}${t.leaderPlanToday}` : ""}
                  </h3>
                  <ul className="mt-1.5 grid gap-1.5">
                    {plan.team.map((person) => {
                      const employed = person.from <= date && (!person.to || person.to >= date);
                      if (!employed) return null;
                      const shift = shiftOf(person.id, date);
                      const away = awayOf(person.id, date);
                      const cannot = cannotOf(person.id, date);
                      const unsent = plan.changed.includes(`${person.id}:${date}`);
                      const disabled = past || plan.locked || busy;
                      const detail = shift
                        ? `${shift.start}–${shift.end}${shift.task ? `${t.comma}${shift.task}` : ""}`
                        : t.leaderPlanFree;
                      return (
                        <li key={person.id}>
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={(event) => open({ staff: person, date }, event.currentTarget)}
                            aria-haspopup="dialog"
                            className={`flex min-h-[56px] w-full items-center gap-3 rounded-2xl bg-white px-3 py-2 text-start ring-1 ring-ink-200/70 transition hover:ring-brand-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-default disabled:hover:ring-ink-200/70 ${past ? "opacity-[0.85]" : ""}`}
                            data-leader-cell={`${person.name}:${date}`}
                          >
                            <Initials name={person.name} size="sm" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-semibold text-ink-900">
                                {person.name}
                                {several && person.department_id
                                  ? `${t.comma}${departmentName.get(person.department_id) ?? ""}`
                                  : ""}
                              </span>
                              {(away || cannot.length > 0) && (
                                <span className="block text-xs text-rose-700">
                                  {away
                                    ? away.asked
                                      ? t.leaderPlanAsked
                                      : t.leaderPlanAway
                                    : cannot
                                        .map((item) =>
                                          item.start
                                            ? `${t.leaderPlanCannot} ${item.start}–${item.end}`
                                            : t.leaderPlanCannot,
                                        )
                                        .join(lang === "fa" ? "، " : ", ")}
                                </span>
                              )}
                            </span>
                            <span className="flex-none text-end">
                              <span
                                className={`block text-sm tabular-nums ${shift ? "font-semibold text-ink-900" : "text-ink-600"}`}
                              >
                                {detail}
                              </span>
                              {unsent && (
                                <span
                                  className="block text-xs font-semibold text-amber-800"
                                  data-leader-unsent
                                >
                                  {t.leaderPlanUnsent}
                                </span>
                              )}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
        </div>
      )}

      <dialog
        ref={sheet}
        onClose={() => {
          setTarget(null);
          opener.current?.focus();
        }}
        aria-labelledby="leader-sheet-title"
        className="bottom-0 top-auto m-0 max-h-[92vh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-white p-5 pt-0 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-ink-900 shadow-[0_-20px_50px_-20px_rgba(11,20,38,0.45)] backdrop:bg-ink-900/50 sm:bottom-auto sm:top-[10vh] sm:mx-auto sm:max-w-md sm:rounded-3xl"
        data-leader-sheet
      >
        {target && (
          <ShiftSheet
            key={`${target.staff.id}:${target.date}:${current?.start ?? ""}`}
            lang={lang}
            target={target}
            current={current}
            types={plan.types}
            typeName={typeName(current?.type_id ?? null)}
            away={awayOf(target.staff.id, target.date)}
            busy={busy}
            said={said}
            onClose={close}
            onSave={async (body) => {
              if (await act({ op: "shift", staff: target.staff.id, date: target.date, ...body }))
                close();
            }}
          />
        )}
      </dialog>
    </Section>
  );
}

function ShiftSheet({
  lang,
  target,
  current,
  types,
  typeName,
  away,
  busy,
  said,
  onClose,
  onSave,
}: {
  lang: StaffLang;
  target: Target;
  current: LeaderPlan["shifts"][number] | null;
  types: LeaderPlan["types"];
  typeName: string | null;
  away: LeaderPlan["away"][number] | null;
  busy: boolean;
  said: { ok: boolean; text: string } | null;
  onClose: () => void;
  onSave: (body: Record<string, unknown>) => void;
}) {
  const t = STAFF_COPY[lang];
  const [start, setStart] = useState(current?.start ?? "08:00");
  const [end, setEnd] = useState(current?.end ?? "16:00");
  const [pause, setPause] = useState(String(current?.break ?? 30));
  const [task, setTask] = useState(current?.task ?? "");
  return (
    <>
      <div className="sticky top-0 -mx-5 flex items-center justify-between gap-3 bg-brand-600 py-2 ps-5 pe-2 text-white">
        <h2 id="leader-sheet-title" className="font-display text-lg font-extrabold">
          {target.staff.name}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="grid h-11 w-11 place-items-center rounded-full text-white transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <Icon name="close" className="h-7 w-7" />
          <span className="sr-only">{t.sheetClose}</span>
        </button>
      </div>
      <p className="mt-4 font-semibold text-ink-900">{upperFirst(dayLabel(target.date, lang))}</p>
      <p className="text-sm text-ink-600">
        {current
          ? `${current.start}–${current.end}${typeName ? `${t.comma}${typeName}` : ""}${current.task ? `${t.comma}${current.task}` : ""}`
          : t.leaderPlanFree}
      </p>
      {away && (
        <p className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {away.asked ? t.leaderPlanAsked : t.leaderPlanAway}
        </p>
      )}

      <div className="mt-4">
        <label htmlFor="leader-task" className={fieldLabel}>
          {t.leaderShiftTask}
        </label>
        <input
          id="leader-task"
          value={task}
          onChange={(event) => setTask(event.target.value)}
          maxLength={60}
          className={`${field} mt-1`}
        />
      </div>

      {types.length > 0 && (
        <>
          <h3 className="mt-4 text-sm font-semibold text-ink-700">{t.leaderShiftTypes}</h3>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {types.map((type) => (
              <button
                key={type.id}
                type="button"
                disabled={busy}
                onClick={() =>
                  onSave({
                    start: type.start,
                    end: type.end,
                    break: type.break,
                    type: type.id,
                    task,
                  })
                }
                className={`${smallButton} min-h-[52px] flex-col !gap-0`}
                data-leader-type={type.name}
              >
                <span>{type.name}</span>
                <span className="text-xs font-normal tabular-nums text-ink-600">
                  {type.start}–{type.end}
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      <h3 className="mt-4 text-sm font-semibold text-ink-700">{t.leaderShiftOwn}</h3>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <label className="text-xs text-ink-600">
          {t.leaderShiftFrom}
          <input
            type="time"
            value={start}
            onChange={(event) => setStart(event.target.value)}
            className={`${field} mt-1`}
            data-leader-start
          />
        </label>
        <label className="text-xs text-ink-600">
          {t.leaderShiftTo}
          <input
            type="time"
            value={end}
            onChange={(event) => setEnd(event.target.value)}
            className={`${field} mt-1`}
            data-leader-end
          />
        </label>
        <label className="col-span-2 text-xs text-ink-600 sm:col-span-1">
          {t.leaderShiftBreak}
          <input
            type="number"
            min={0}
            max={240}
            inputMode="numeric"
            value={pause}
            onChange={(event) => setPause(event.target.value)}
            className={`${field} mt-1`}
          />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          className={primaryButton}
          onClick={() => onSave({ start, end, break: Number(pause || 0), task })}
          data-leader-save
        >
          {t.leaderShiftSave}
        </button>
        {current && (
          <button
            type="button"
            disabled={busy}
            className={secondaryButton}
            onClick={() => onSave({ remove: true })}
            data-leader-remove
          >
            {t.leaderShiftRemove}
          </button>
        )}
      </div>
      <p
        aria-live="polite"
        className={`mt-2 text-sm ${said?.ok ? "text-emerald-800" : "text-amber-800"}`}
      >
        {said && !said.ok ? said.text : ""}
      </p>
    </>
  );
}
