import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown } from "lucide-react";

import { AdminPageHeader, SectionHead, longWhen } from "@/components/admin/parts";
import { BUTTON, CARD, PRIMARY_BUTTON } from "@/components/admin/tokens";
import { accountsExist, IDLE_MINUTES, SESSION_HOURS, sharedPasswordOpen } from "@/lib/admin-accounts";
import { dedicatedCookieSecret, requireAdmin } from "@/lib/admin-auth";
import { adminDatabaseHealth, dbMisconfigured, getSearchConsoleReport } from "@/lib/db";
import { jobStatus, mailFailures30, salesStats } from "@/lib/sales-db";
import { adminReminderSettings } from "@/lib/staff-db";

export const metadata: Metadata = { title: "System" };
export const dynamic = "force-dynamic";

type Check = { title: string; state: string; ok: boolean; note: string };

const ago = (iso: string | null | undefined) => {
  if (!iso) return null;
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  return minutes < 2 ? "lige nu" : minutes < 120 ? `for ${minutes} minutter siden` : longWhen(iso);
};

/*
 * What is connected and what needs doing (14 December 2026): in words, not
 * variable names. A setting's name is shown only where something has to be
 * set, as the place to set it. The schedule, the staff app's notices, the
 * accounts and the backup are here too; the machinery speaks only here and,
 * when something is wrong, as one line on the overview.
 */
export default async function SystemPage() {
  await requireAdmin();
  const actor = await requireAdmin();
  const owner = actor.role === "owner";
  const [database, searchReport, jobs, reminders, failures, sales, accounts, sharedOpen] =
    await Promise.all([
      adminDatabaseHealth(),
      getSearchConsoleReport(),
      jobStatus(),
      adminReminderSettings().catch(() => null),
      mailFailures30(),
      salesStats(),
      accountsExist(),
      sharedPasswordOpen(),
    ]);
  const mail = Boolean(process.env.RESEND_API_KEY);
  const windsor = Boolean(process.env.WINDSOR_API_KEY);
  const push = Boolean(process.env.STAFF_PUSH_PUBLIC_KEY && process.env.STAFF_PUSH_PRIVATE_KEY);
  const cronKey = Boolean(process.env.CRON_SECRET);
  const lastSweep = reminders?.lastRun ?? null;
  const sweepAge = lastSweep ? (Date.now() - new Date(lastSweep).getTime()) / 60_000 : null;
  const sync = jobs.search_sync;

  const checks: Check[] = [
    {
      title: "Database",
      state:
        database === "ready"
          ? "Forbundet"
          : database === "error"
            ? "Forbindelsesfejl"
            : "Ikke forbundet",
      ok: database === "ready",
      note:
        database === "ready"
          ? "Beskeder, medarbejdere og konti kunne læses lige nu. Den gratis database har 100 timers drift om måneden; forbruget ses i Neon."
          : dbMisconfigured
            ? "Forbindelsen er sat, men kan ikke bruges. Ret databaseadressen i Vercel, og udgiv igen."
            : database === "error"
              ? "Databasen svarer ikke. Se dens status i Vercel og Neon."
              : "Forbind en Postgres-database til projektet i Vercel.",
    },
    {
      title: "Mail",
      state: !mail ? "Ikke sat op" : failures ? `${failures} fejl på 30 dage` : "Sat op",
      ok: mail && !failures,
      note: !mail
        ? "Uden en nøgle til mailudbyderen (RESEND_API_KEY i Vercel) sendes ingen svar, tilbud, invitationer eller påmindelser."
        : failures
          ? "Nogle beskeders mailkopi kom ikke frem. Årsagen står på hver besked."
          : "Svar, tilbud og invitationer går gennem mailudbyderen.",
    },
    {
      title: "Planlagte kørsler",
      state:
        sweepAge === null
          ? "Har ikke kørt"
          : sweepAge > 30
            ? `Sidst ${ago(lastSweep)}`
            : `Kører, sidst ${ago(lastSweep)}`,
      ok: sweepAge !== null && sweepAge <= 30,
      note: `Hvert 20. minut fra kl. 4.00 til 23.40 (om sommeren 5.00 til 0.40): medarbejdernes påmindelser, kl. 5 de ændrede sider til IndexNow, kl. 7 en mail om dagens opfølgninger og hver nat sletning af henvendelser, der ikke er sket noget med i 24 måneder. GitHub kører ofte langt sjældnere end hvert 20. minut; morgenkørslen sikres af Vercel hver dag mellem kl. 7 og 8.${cronKey ? "" : " Kaldet er ikke låst med en nøgle (CRON_SECRET i Vercel og som secret på GitHub)."}`,
    },
    {
      title: "Notifikationer på telefonen",
      state: push ? "Sat op" : "Ikke sat op",
      ok: push,
      note: push
        ? "Medarbejdere kan slå notifikationer til under Mig i stempeluret."
        : "Uden nøglerne STAFF_PUSH_PUBLIC_KEY og STAFF_PUSH_PRIVATE_KEY i Vercel får medarbejderne ingen påmindelser på telefonen.",
    },
    {
      title: "Google og SEO",
      state: !searchReport.available
        ? "Kan ikke læses"
        : windsor
          ? sync
            ? sync.value === "ok"
              ? `Hentet automatisk ${ago(sync.at)}`
              : "Den automatiske hentning fejlede"
            : "Hentes automatisk kl. 6"
          : searchReport.report
            ? "Rapport gemt"
            : "Ingen rapport endnu",
      ok: searchReport.available && Boolean(searchReport.report) && (!sync || sync.value === "ok"),
      note: windsor
        ? "Search Console-rapporten for de seneste fire uger hentes hver morgen."
        : "Rapporten indlæses som fil under Google & SEO. Med en nøgle til Windsor (WINDSOR_API_KEY i Vercel) hentes den hver morgen.",
    },
    {
      title: "Login",
      state: !accounts
        ? "Kun fælles adgangskode"
        : sharedOpen
          ? "Konti, og den fælles adgangskode virker stadig"
          : "Personlige konti med kode",
      ok: accounts && !sharedOpen,
      note: !accounts
        ? "Opret en ejerkonto under Konti og adgang. Så virker den fælles adgangskode ikke længere."
        : sharedOpen
          ? "Den fælles adgangskode lukkes, når en ejer har valgt sin adgangskode, medmindre ADMIN_PASSWORD_LOGIN står til on i Vercel."
          : `Hver person logger ind med e-mail, adgangskode og en kode fra telefonen. Logget ud efter ${IDLE_MINUTES} minutter uden brug og efter ${SESSION_HOURS} timer.${dedicatedCookieSecret ? "" : " Cookien signeres med en nøgle afledt af adgangskoden; en egen nøgle (ADMIN_COOKIE_SECRET i Vercel) er bedre."}`,
    },
  ];

  return (
    <div className="space-y-8">
      <AdminPageHeader
        eyebrow="Kestro · drift"
        title="Systemstatus"
        description="Hvad der er forbundet, og hvad der kræver noget. Nøgler og adgangskoder vises aldrig."
        actions={
          <form action="/admin/system" method="get">
            <button className={BUTTON}>Kontrollér igen</button>
          </form>
        }
      />
      <section aria-label="Forbindelser" className={`${CARD} divide-y divide-white/10 overflow-hidden`}>
        {checks.map((check) => (
          <div key={check.title} className="grid gap-3 p-5 sm:grid-cols-[12rem_minmax(0,1fr)] sm:p-6">
            <h2 className="font-semibold">{check.title}</h2>
            <div>
              <p
                className={`inline-flex items-center gap-2 text-sm font-semibold ${check.ok ? "text-emerald-200" : "text-amber-200"}`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${check.ok ? "bg-emerald-300" : "bg-amber-300"}`}
                />
                {check.state}
              </p>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-paper/75">{check.note}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="access-title" className={`${CARD} p-5 sm:p-6`}>
          <h2 id="access-title" className="text-base font-semibold">
            Konti og adgang
          </h2>
          <p className="mt-2 text-sm leading-6 text-paper/75">
            Du er logget ind som {actor.name}
            {actor.shared ? "" : `, ${actor.email}`}. Hvem der må hvad, og hvem der gjorde hvad.
          </p>
          <Link href="/admin/konti" className={`${PRIMARY_BUTTON} mt-4`}>
            Åbn konti og adgang
          </Link>
        </section>
        <section id="backup" aria-labelledby="backup-title" className={`${CARD} scroll-mt-6 p-5 sm:p-6`}>
          <h2 id="backup-title" className="text-base font-semibold">
            Backup
          </h2>
          <p className="mt-2 text-sm leading-6 text-paper/75">
            Alt, panelet gemmer, i én fil: beskeder, tilbud, medarbejdere, vagter, timer og teamet.
            Adgangskoder og koder er ikke med.{" "}
            {sales.lastBackupAt
              ? `Sidst hentet ${longWhen(sales.lastBackupAt)}.`
              : "Der er ikke hentet en backup endnu."}{" "}
            Overviewet minder ejeren om det efter 30 dage.
          </p>
          {owner ? (
            <a href="/api/admin/backup" download className={`${BUTTON} mt-4`} data-backup>
              Hent fuld backup
            </a>
          ) : (
            <p className="mt-4 text-sm text-paper/70">Kun en ejer kan hente backuppen.</p>
          )}
        </section>
      </div>

      <section aria-label="Vedligeholdelse">
        <SectionHead
          title="Vedligeholdelse"
          note="Nøgler og databasen ændres i hostingprojektet, ikke her."
        />
        <div className={`${CARD} mt-4 flex flex-wrap gap-3 p-5`}>
          <a
            href="https://vercel.com/web-mak/kestro"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center rounded-md border border-white/15 px-4 text-sm font-medium text-paper/90 hover:border-brand-300"
          >
            Åbn Vercel ↗
          </a>
          <a
            href="https://github.com/alirezadk2016/kestro"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center rounded-md border border-white/15 px-4 text-sm font-medium text-paper/90 hover:border-brand-300"
          >
            Åbn kildekode ↗
          </a>
        </div>
      </section>

      <details className={`${CARD} group p-5 sm:p-6`}>
        <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-300">
          <h2 className="text-base font-semibold">Sådan bruger du panelet</h2>
          <ChevronDown
            aria-hidden="true"
            size={18}
            className="flex-none text-brand-200 transition-transform duration-150 group-open:rotate-180"
          />
        </summary>
        <ul className="mt-4 grid gap-6 sm:grid-cols-2">
          {[
            {
              title: "Svar en kunde",
              text: "Åbn beskeden, vælg en skabelon eller skriv selv. Kladden gemmes, mens du skriver, og svaret sendes som e-mail.",
              href: "/admin/beskeder",
              label: "Åbn beskeder",
            },
            {
              title: "Send et tilbud",
              text: "Under Tilbud på en besked skriver du linjer og priser. Se PDF'en, og send den til kunden.",
              href: "/admin/beskeder",
              label: "Åbn beskeder",
            },
            {
              title: "Planlæg næste skridt",
              text: "Giv en besked et salgstrin, en værdi og en dato. På datoen står den under Opfølgning.",
              href: "/admin/opfoelgning",
              label: "Åbn opfølgning",
            },
            {
              title: "Find alt om en kunde",
              text: "Kontakter samler alle henvendelser fra én e-mailadresse, og deres data kan hentes som én fil.",
              href: "/admin/kontakter",
              label: "Åbn kontakter",
            },
            {
              title: "Medarbejdere og vagter",
              text: "Daglig drift viser, hvem der er på arbejde, vagtplanen, anmodninger og beskeder. Administration har afdelinger, stempelure og lønudtræk.",
              href: "/admin/medarbejdere",
              label: "Åbn medarbejdere",
            },
            {
              title: "Godkend det, der venter",
              text: "Fravær, rettelser, bytte og ledige vagter står under Anmodninger. Et tal på fanen viser, hvor meget der venter.",
              href: "/admin/medarbejdere?vis=anmodninger",
              label: "Åbn anmodninger",
            },
            {
              title: "Se trafikken",
              text: "Hvor besøgene kommer fra, og hvilken side de starter på. Dagene følger dansk tid.",
              href: "/admin/trafik",
              label: "Åbn trafik",
            },
            {
              title: "Find hvad som helst",
              text: "Søgefeltet i menuen finder beskeder, kontakter, medarbejdere og teamet på én gang.",
              href: "/admin/soeg",
              label: "Åbn søgning",
            },
          ].map((workflow) => (
            <li key={workflow.title} className="min-w-0">
              <h3 className="text-sm font-semibold">{workflow.title}</h3>
              <p className="mt-2 text-sm leading-6 text-paper/75">{workflow.text}</p>
              <Link
                href={workflow.href}
                className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-brand-200 underline underline-offset-4"
              >
                {workflow.label}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
