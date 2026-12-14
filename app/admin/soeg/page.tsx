import type { Metadata } from "next";
import Link from "next/link";

import { shortWhen } from "@/components/admin/parts";
import { BUTTON, CARD, INPUT, PAGE_TITLE, SEARCH_ROW } from "@/components/admin/tokens";
import { requireAdmin } from "@/lib/admin-auth";
import { searchContacts, searchEnquiries } from "@/lib/db";
import { EMPLOYMENT_LABEL } from "@/lib/staff-copy";
import { adminSearchStaff } from "@/lib/staff-db";
import { getTeam } from "@/lib/team";

export const metadata: Metadata = { title: "Søg" };
export const dynamic = "force-dynamic";

type Query = Record<string, string | string[] | undefined>;
const scalar = (value: Query[string]) => (typeof value === "string" ? value : "");

const ROW =
  "group grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3 transition-colors hover:bg-white/[0.035] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-300 sm:px-5";

/*
 * The panel's one search (14 December 2026). The sidebar held three
 * searches with three reaches (the messages, the employees, the follow-ups)
 * and none of them looked everywhere: a name typed in the wrong one found
 * nothing. This one asks every part at once; the lists keep their own
 * filters, which narrow what is already on the screen.
 */
export default async function SearchPage({ searchParams }: { searchParams: Promise<Query> }) {
  await requireAdmin();
  const q = scalar((await searchParams).q)
    .trim()
    .slice(0, 120);
  const [enquiries, contacts, staff, team] = q
    ? await Promise.all([
        searchEnquiries({ q, status: "all", pageSize: 8 }),
        searchContacts({ q, pageSize: 6 }),
        adminSearchStaff(q),
        getTeam(),
      ])
    : [null, null, [], []];
  const needle = q.toLocaleLowerCase("da-DK");
  const people = team.filter((person) =>
    [person.name, person.role.da, person.email ?? ""].some((value) =>
      value.toLocaleLowerCase("da-DK").includes(needle),
    ),
  );
  const found =
    (enquiries?.total ?? 0) + (contacts?.total ?? 0) + staff.length + (q ? people.length : 0);

  const section = (title: string, count: number, more: string | null, children: React.ReactNode) =>
    count > 0 && (
      <section aria-labelledby={`hits-${title}`} className="space-y-2">
        <h2
          id={`hits-${title}`}
          className="flex items-baseline justify-between gap-3 text-sm font-semibold"
        >
          <span>
            {title} <span className="font-normal tabular-nums text-paper/70">{count}</span>
          </span>
          {more && (
            <Link
              href={more}
              className="inline-flex min-h-11 items-center text-[13px] font-semibold text-brand-200 hover:text-paper"
            >
              Se alle
            </Link>
          )}
        </h2>
        <ul className={`${CARD} overflow-hidden`}>{children}</ul>
      </section>
    );

  return (
    <div className="space-y-6">
      <header>
        <h1 className={PAGE_TITLE}>Søg</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-paper/75">
          Beskeder, kontakter, medarbejdere og teamet på én gang.
        </p>
      </header>
      <form
        key={q}
        role="search"
        aria-label="Søg i panelet"
        method="get"
        action="/admin/soeg"
        className={SEARCH_ROW}
      >
        <div className="min-w-0">
          <label htmlFor="panel-search" className="sr-only">
            Søg efter navn, e-mail, telefon, nummer eller tekst
          </label>
          <input
            id="panel-search"
            type="search"
            name="q"
            defaultValue={q}
            maxLength={120}
            autoFocus={!q}
            placeholder="Navn, e-mail, telefon, nummer eller tekst"
            className={`${INPUT} w-full placeholder:text-paper/65`}
          />
        </div>
        <button className={BUTTON}>Søg</button>
      </form>

      {q && (
        <p className="text-sm tabular-nums text-paper/75" data-search-total={found}>
          {found === 0
            ? `Intet fundet for “${q}”.`
            : `${found.toLocaleString("da-DK")} ${found === 1 ? "resultat" : "resultater"} for “${q}”`}
        </p>
      )}

      {enquiries &&
        section(
          "Beskeder",
          enquiries.total,
          enquiries.total > enquiries.items.length
            ? `/admin/beskeder?status=all&q=${encodeURIComponent(q)}`
            : null,
          enquiries.items.map((item) => (
            <li key={item.id} className="border-b border-white/10 last:border-b-0">
              <Link href={`/admin/beskeder/${item.id}`} prefetch={false} className={ROW}>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold group-hover:text-brand-200">
                    {item.name}
                    {item.company && (
                      <span className="font-normal text-paper/70">, {item.company}</span>
                    )}
                  </span>
                  <span className="block truncate text-[13px] leading-5 text-paper/75">
                    {item.message}
                  </span>
                </span>
                <time
                  dateTime={item.created_at}
                  className="whitespace-nowrap text-[13px] tabular-nums text-paper/70"
                >
                  {shortWhen(item.created_at)}
                </time>
              </Link>
            </li>
          )),
        )}

      {contacts &&
        section(
          "Kontakter",
          contacts.total,
          contacts.total > contacts.items.length
            ? `/admin/kontakter?q=${encodeURIComponent(q)}`
            : null,
          contacts.items.map((contact) => (
            <li key={contact.id} className="border-b border-white/10 last:border-b-0">
              <Link href={`/admin/kontakter/${contact.id}`} prefetch={false} className={ROW}>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold group-hover:text-brand-200">
                    {contact.name || contact.email}
                  </span>
                  <span className="block truncate text-[13px] leading-5 text-paper/75">
                    {[contact.email, contact.company, contact.phone].filter(Boolean).join(", ")}
                  </span>
                </span>
                <span className="whitespace-nowrap text-[13px] tabular-nums text-paper/70">
                  {contact.enquiryCount} {contact.enquiryCount === 1 ? "besked" : "beskeder"}
                </span>
              </Link>
            </li>
          )),
        )}

      {section(
        "Medarbejdere",
        staff.length,
        null,
        staff.map((person) => (
          <li key={person.id} className="border-b border-white/10 last:border-b-0">
            <Link href={`/admin/medarbejdere/${person.id}`} prefetch={false} className={ROW}>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold group-hover:text-brand-200">
                  {person.name}
                  {!person.active && <span className="font-normal text-paper/70"> (fratrådt)</span>}
                </span>
                <span className="block truncate text-[13px] leading-5 text-paper/75">
                  {[
                    `Nr. ${person.number}`,
                    person.title,
                    EMPLOYMENT_LABEL.da[person.employment].toLowerCase(),
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </span>
              </span>
              <span className="whitespace-nowrap text-[13px] text-paper/70">
                {person.phone ?? ""}
              </span>
            </Link>
          </li>
        )),
      )}

      {q &&
        section(
          "Teamet på sitet",
          people.length,
          null,
          people.map((person) => (
            <li key={person.id} className="border-b border-white/10 last:border-b-0">
              <Link href={`/admin/team/${person.id}`} prefetch={false} className={ROW}>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold group-hover:text-brand-200">
                    {person.name}
                  </span>
                  <span className="block truncate text-[13px] leading-5 text-paper/75">
                    {person.role.da}
                  </span>
                </span>
                <span />
              </Link>
            </li>
          )),
        )}

      {!q && (
        <p className="text-sm text-paper/75">
          Skriv et navn, en e-mailadresse, et telefonnummer, et medarbejdernummer eller et ord fra
          en besked.
        </p>
      )}
    </div>
  );
}
