import type { Metadata } from "next";
import Link from "next/link";

import { AdminPageHeader, EmptyState } from "@/components/admin/parts";
import { InboxRow } from "@/components/admin/InboxRow";
import { CARD, FIGURE, PRIMARY_BUTTON } from "@/components/admin/tokens";
import { AlertIcon, ClockIcon, InboxIcon } from "@/components/admin/icons";
import {
  adminDatabaseHealth,
  getAcquisitionStats,
  searchEnquiries,
  searchFollowUps,
} from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth";
import { salesStats, STAGE_LABEL } from "@/lib/sales-db";
import {
  adminOpenRequests,
  adminReports,
  adminStaffBoard,
  adminSwaps,
  adminWaiting,
} from "@/lib/staff-db";
import { waitingTotal } from "@/lib/staff-waiting";
import { absenceOn, localDate } from "@/lib/staff-time";
import { decimal } from "@/lib/format";

export const metadata: Metadata = { title: "Oversigt" };
export const dynamic = "force-dynamic";

/*
 * The overview: what is waiting, then how the site is doing.
 *
 * 11 December 2026 (the owner: the panel had become crowded): the right
 * column keeps the week's visits only. The Google card repeated a weekly
 * report that has its own page, and the System card listed three green
 * lines on every visit; the machinery now speaks only when something is
 * wrong, as one notice above the work, linking to System.
 */

const PANEL = `${CARD} overflow-hidden`;
const PANEL_HEAD =
  "flex min-h-14 items-center justify-between gap-4 border-b border-white/[0.08] px-5 py-3";
const PANEL_TITLE = "text-sm font-semibold text-paper";
const PANEL_LINK =
  "inline-flex min-h-11 items-center text-sm font-medium text-brand-200 hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-300";

const dayLabel = (date: string, today: string) =>
  date === today
    ? "I dag"
    : new Date(`${date}T12:00:00Z`).toLocaleDateString("da-DK", {
        day: "numeric",
        month: "short",
        timeZone: "Europe/Copenhagen",
      });

export default async function AdminHome() {
  await requireAdmin();
  const actor = await requireAdmin();
  const [
    queue,
    followUps,
    traffic,
    database,
    staffBoard,
    staffWaiting,
    staffSwaps,
    staffOpenAsked,
    staffReports,
    sales,
  ] = await Promise.all([
    searchEnquiries({ status: "active", pageSize: 6 }),
    searchFollowUps({ scope: "due", pageSize: 5 }),
    getAcquisitionStats({ days: 7 }),
    adminDatabaseHealth(),
    /* The staff at a glance (29 November 2026). The time clock is a second
       product on the same panel; if its tables cannot be read the rest of
       the overview still loads. */
    adminStaffBoard(new Date(Date.now() - 40 * 3_600_000).toISOString()).catch(() => null),
    adminWaiting().catch(() => null),
    /* Counted as the staff page counts (lib/staff-waiting.ts). */
    adminSwaps().catch(() => null),
    adminOpenRequests().catch(() => null),
    adminReports().catch(() => null),
    salesStats(),
  ]);
  const staffToday = localDate(new Date());
  const staffActive = staffBoard?.filter((person) => person.active) ?? [];
  const staffIn = staffActive.filter((person) => person.state.state !== "out").length;
  const staffOff = staffActive.filter((person) => absenceOn(staffToday, person.absences)).length;
  const staffWaitingTotal = waitingTotal({
    waiting: staffWaiting,
    swaps: staffSwaps,
    openAsked: staffOpenAsked,
    reports: staffReports,
  });
  const mailReady = Boolean(process.env.RESEND_API_KEY);
  const active = queue.counts.new + queue.counts.read + queue.counts.replied;
  const overdue = followUps.available ? followUps.counts.overdue : 0;

  /* The third figure is how fast answers go out (14 December 2026): the
     follow-up count it replaced stood twice on the page, here and in the
     "Følg op i dag" card under it. */
  const median = sales.medianReplyHours;
  const replyTime =
    median === null
      ? "—"
      : median < 1
        ? `${Math.max(1, Math.round(median * 60))} min`
        : median < 48
          ? `${decimal(Math.round(median * 10) / 10)} t`
          : `${decimal(Math.round(median / 24))} d`;
  const work = [
    {
      label: "Nye beskeder",
      value: queue.available ? decimal(queue.counts.new) : "—",
      href: "/admin/beskeder?status=new",
      note: "Ikke åbnet endnu",
      warn: false,
    },
    {
      label: "Venter over et døgn",
      value: sales.available ? decimal(sales.waitingOver24h) : "—",
      href: "/admin/beskeder?status=active&sort=oldest",
      note: `${decimal(active)} aktive i alt`,
      warn: sales.waitingOver24h > 0,
    },
    {
      label: "Svartid",
      value: sales.available ? replyTime : "—",
      href: "/admin/beskeder?status=replied",
      note:
        sales.received30 > 0
          ? `Median, ${decimal(sales.replied30)} af ${decimal(sales.received30)} besvaret på 30 dage`
          : "Ingen henvendelser de seneste 30 dage",
      warn: false,
    },
  ];
  const backupAge = sales.lastBackupAt
    ? Math.floor((Date.now() - new Date(sales.lastBackupAt).getTime()) / 86_400_000)
    : null;
  const backupDue = actor.role === "owner" && !actor.shared && (backupAge === null || backupAge > 30);

  const visits = traffic.totals.visits;
  const before = traffic.previousVisits;
  const change =
    traffic.available && before > 0 ? Math.round(((visits - before) / before) * 100) : null;
  const peak = Math.max(1, ...traffic.daily.map((day) => day.visits));
  const topSources = traffic.sources.slice(0, 3);
  const problems = [
    database === "ready" ? null : "databasen",
    mailReady ? null : "mailafsendelsen",
  ].filter((problem): problem is string => problem !== null);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Kestro · arbejdsrum"
        title="Oversigt"
        compactMobile
        description="Det, der venter på svar, og hvordan sitet har det."
        actions={
          /* The main button only while there is something new to open
             (13 December 2026): it pointed at an empty list. */
          queue.counts.new > 0 ? (
            <Link href="/admin/beskeder?status=new" className={PRIMARY_BUTTON}>
              <InboxIcon /> Nye beskeder ({decimal(queue.counts.new)})
            </Link>
          ) : undefined
        }
      />

      {problems.length > 0 && (
        <p
          role="status"
          data-home-system
          className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-amber-300/30 bg-amber-300/[0.06] px-5 py-2 text-sm leading-6 text-amber-100"
        >
          <span className="inline-flex min-w-0 items-center gap-2">
            <AlertIcon />
            {problems.length === 1
              ? `Der er et problem med ${problems[0]}.`
              : `Der er problemer med ${problems.join(" og ")}.`}
          </span>
          <Link href="/admin/system" className={PANEL_LINK}>
            Se System
          </Link>
        </p>
      )}

      {backupDue && (
        <p
          data-home-backup
          className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-white/15 px-5 py-2 text-sm leading-6 text-paper/85"
        >
          <span>
            {backupAge === null
              ? "Der er ikke hentet en backup af panelet endnu."
              : `Den seneste backup er ${backupAge} dage gammel.`}
          </span>
          <Link href="/admin/system#backup" className={PANEL_LINK}>
            Hent en backup
          </Link>
        </p>
      )}

      {/* The work, as three figures on one surface. The first leads: an
          unopened message is the one thing on this page that costs a
          customer if it waits. */}
      <section aria-label="Arbejdsstatus" className={`${CARD} px-1`}>
        {/* On a phone the three are rows, the figure at the thumb's side;
            from sm they stand side by side. */}
        <dl className="grid divide-y divide-white/[0.08] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {work.map((item, index) => (
            <div
              key={item.label}
              className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-3 sm:block sm:px-5 sm:py-5"
            >
              <dt className="col-start-1 row-start-1 text-sm font-medium leading-5 text-paper/80 sm:text-paper/70">
                {item.label}
              </dt>
              <dd className="contents sm:block">
                <Link
                  href={item.href}
                  className={`col-start-2 row-span-2 row-start-1 inline-flex min-h-11 min-w-11 items-center justify-end rounded transition-colors hover:text-brand-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-300 sm:mt-1 sm:justify-start ${index === 0 ? "text-brand-300" : "text-paper"}`}
                >
                  <span
                    className={`${FIGURE} leading-none ${index === 0 ? "text-4xl sm:text-5xl" : "text-3xl sm:text-4xl"} ${item.warn ? "text-amber-200" : ""}`}
                  >
                    {item.value}
                  </span>
                </Link>
                <span className="col-start-1 row-start-2 block text-[13px] leading-5 text-paper/70 sm:mt-1">
                  {item.note}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 gap-6">
          <section aria-labelledby="recent-title" className={PANEL}>
            <div className={PANEL_HEAD}>
              <h2 id="recent-title" className={PANEL_TITLE}>
                Seneste henvendelser
              </h2>
              <Link href="/admin/beskeder" className={PANEL_LINK}>
                Alle beskeder
              </Link>
            </div>
            {!queue.available ? (
              <div className="p-5">
                <EmptyState
                  headingLevel={3}
                  Icon={AlertIcon}
                  title="Beskeder kunne ikke hentes"
                  description="Forbindelsen til arkivet skal kontrolleres. Dette er ikke en tom indbakke."
                  action={
                    <Link href="/admin/system" className={PANEL_LINK}>
                      Åbn Systemstatus
                    </Link>
                  }
                />
              </div>
            ) : queue.items.length ? (
              <ul>
                {queue.items.map((enquiry) => (
                  <InboxRow key={enquiry.id} enquiry={enquiry} />
                ))}
              </ul>
            ) : (
              <div className="p-5">
                <EmptyState
                  headingLevel={3}
                  Icon={InboxIcon}
                  title="Ingen aktive beskeder"
                  description="Nye henvendelser vises her. Tidligere beskeder kan findes i arkivet."
                  action={
                    <Link href="/admin/beskeder?status=archived" className={PANEL_LINK}>
                      Åbn arkivet
                    </Link>
                  }
                />
              </div>
            )}
          </section>
          {(!followUps.available || followUps.items.length > 0) && (
          <section aria-label="Planlagt opfølgning" className={PANEL}>
            <div className={PANEL_HEAD}>
              <h2 className={PANEL_TITLE}>
                Følg op i dag
                {overdue > 0 && (
                  <span className="ml-2 font-normal text-amber-200">{decimal(overdue)} forsinkede</span>
                )}
              </h2>
              <Link href="/admin/opfoelgning" className={PANEL_LINK}>
                Alle opfølgninger
              </Link>
            </div>
            {!followUps.available ? (
              <div className="p-5">
                <EmptyState
                  headingLevel={3}
                  Icon={ClockIcon}
                  title="Opfølgninger kunne ikke hentes"
                  description="Kontrollér forbindelsen under System, før du vurderer dagens opfølgninger."
                />
              </div>
            ) : followUps.items.length ? (
              <ul>
                {followUps.items.map((enquiry) => {
                  const late = Boolean(
                    enquiry.follow_up_on && enquiry.follow_up_on < followUps.today,
                  );
                  return (
                    <li key={enquiry.id} className="border-b border-white/[0.07] last:border-b-0">
                      <Link
                        href={`/admin/beskeder/${enquiry.id}`}
                        prefetch={false}
                        className="group grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-5 py-3 transition-colors hover:bg-white/[0.035] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-300"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-paper group-hover:text-brand-200">
                            {enquiry.name}
                          </span>
                          <span className="block text-[13px] leading-5 text-paper/70 [overflow-wrap:anywhere]">
                            {enquiry.priority === "high" ? "Høj prioritet, " : ""}
                            {enquiry.company || enquiry.subject || "Ingen virksomhed oplyst"}
                          </span>
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-xs font-medium tabular-nums ${late ? "bg-amber-400/15 text-amber-200" : "bg-brand-500/10 text-brand-200"}`}
                        >
                          <time dateTime={enquiry.follow_up_on ?? undefined}>
                            {enquiry.follow_up_on
                              ? dayLabel(enquiry.follow_up_on, followUps.today)
                              : "Ingen dato"}
                          </time>
                          {late && <span className="sr-only">, forsinket</span>}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </section>
          )}
        </div>

        <div className="grid min-w-0 gap-6 md:grid-cols-2 xl:grid-cols-1">
          {staffBoard && staffActive.length > 0 && (
            <section aria-labelledby="staff-title" className={PANEL} data-home-staff>
              <div className={PANEL_HEAD}>
                <h2 id="staff-title" className={PANEL_TITLE}>
                  Medarbejdere i dag
                </h2>
                <Link href="/admin/medarbejdere" className={PANEL_LINK}>
                  Medarbejdere
                </Link>
              </div>
              <dl className="grid grid-cols-3 gap-3 px-5 py-4">
                <div>
                  <dt className="text-xs text-paper/75">På arbejde</dt>
                  <dd className={`${FIGURE} text-2xl`}>{staffIn}</dd>
                </div>
                <div>
                  <dt className="text-xs text-paper/75">Fravær</dt>
                  <dd className={`${FIGURE} text-2xl`}>{staffOff}</dd>
                </div>
                <div>
                  <dt className="text-xs text-paper/75">Venter på dig</dt>
                  <dd className={`${FIGURE} text-2xl ${staffWaitingTotal ? "text-brand-200" : ""}`}>
                    {staffWaitingTotal}
                  </dd>
                </div>
              </dl>
            </section>
          )}
          {sales.available && (
            <section aria-labelledby="sales-title" className={PANEL} data-home-sales>
              <div className={PANEL_HEAD}>
                <h2 id="sales-title" className={PANEL_TITLE}>
                  Henvendelser og salg
                </h2>
                <Link href="/admin/beskeder?status=all" className={PANEL_LINK}>
                  Beskeder
                </Link>
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-4 px-5 py-4">
                <div>
                  <dt className="text-[13px] text-paper/75">Denne uge</dt>
                  <dd className={`${FIGURE} text-2xl`}>{decimal(sales.thisWeek)}</dd>
                  <dd className="text-[13px] text-paper/70">
                    {decimal(sales.lastWeek)} ugen før
                  </dd>
                </div>
                <div>
                  <dt className="text-[13px] text-paper/75">Denne måned</dt>
                  <dd className={`${FIGURE} text-2xl`}>{decimal(sales.thisMonth)}</dd>
                  <dd className="text-[13px] text-paper/70">
                    {decimal(sales.lastMonth)} måneden før
                  </dd>
                </div>
              </dl>
              <ul className="grid gap-1.5 border-t border-white/[0.07] px-5 py-3 text-sm">
                {(["quoted", "won"] as const).map((stage) => (
                  <li key={stage} className="flex justify-between gap-3">
                    <span className="text-paper/80">
                      {STAGE_LABEL[stage]}{" "}
                      <span className="tabular-nums text-paper/65">
                        ({decimal(sales.pipeline[stage].count)})
                      </span>
                    </span>
                    <span className="tabular-nums text-paper/80">
                      {sales.pipeline[stage].ore > 0
                        ? `${decimal(Math.round(sales.pipeline[stage].ore / 100))} kr.`
                        : "—"}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section aria-labelledby="visits-title" className={PANEL}>
            <div className={PANEL_HEAD}>
              <h2 id="visits-title" className={PANEL_TITLE}>
                Besøg de seneste 7 dage
              </h2>
              <Link href="/admin/trafik?days=7" className={PANEL_LINK}>
                Trafik
              </Link>
            </div>
            {traffic.available ? (
              <div className="px-5 py-4">
                <div className="flex items-end justify-between gap-4">
                  <p>
                    {/* No big 0 for a week without visits (14 December 2026). */}
                    {visits === 0 && before === 0 ? (
                      <span className="block text-sm leading-6 text-paper/75">
                        Ingen besøg registreret de seneste to uger.
                      </span>
                    ) : (
                      <>
                        <span className={`${FIGURE} block text-4xl leading-none`}>
                          {decimal(visits)}
                        </span>
                        <span className="mt-2 block text-[13px] leading-5 text-paper/70">
                          {change === null
                            ? `${decimal(before)} ugen før`
                            : `${change > 0 ? "+" : ""}${change} % mod ugen før (${decimal(before)})`}
                        </span>
                      </>
                    )}
                  </p>
                  {/* Seven days as seven bars: the shape of the week, not a
                      chart to read. The numbers are on the traffic page.
                      A week without visits draws nothing (13 December 2026). */}
                  <span
                    aria-hidden="true"
                    className={`h-12 items-end gap-1 ${visits > 0 ? "flex" : "hidden"}`}
                  >
                    {traffic.daily.map((day) => (
                      <span
                        key={day.day}
                        style={{ height: `${Math.max(6, (day.visits / peak) * 100)}%` }}
                        className="w-2.5 rounded-sm bg-brand-400/70"
                      />
                    ))}
                  </span>
                </div>
                {topSources.length > 0 && (
                  <ul className="mt-4 grid gap-1.5 border-t border-white/[0.07] pt-3 text-sm">
                    {topSources.map((source) => (
                      <li
                        key={`${source.source}-${source.medium}`}
                        className="flex justify-between gap-3"
                      >
                        <span className="min-w-0 truncate text-paper/80">{source.source}</span>
                        <span className="tabular-nums text-paper/65">{decimal(source.visits)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <p className="px-5 py-6 text-sm leading-6 text-paper/70">
                Besøgstal kunne ikke hentes. Kontrollér databasen under System.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
