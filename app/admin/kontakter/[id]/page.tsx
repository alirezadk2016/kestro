import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { InboxRow } from "@/components/admin/InboxRow";
import { longWhen } from "@/components/admin/parts";
import { BUTTON, CARD, EYEBROW, PAGE_TITLE } from "@/components/admin/tokens";
import { ArrowLeftIcon } from "@/components/admin/icons";
import { requireAdmin } from "@/lib/admin-auth";
import { enquiryIdValid } from "@/lib/admin-form";
import { getContact } from "@/lib/db";
import { looksLikeEmail } from "@/lib/mail-safe";

export const metadata: Metadata = { title: "Kontakt" };
export const dynamic = "force-dynamic";

export default async function ContactPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const { id } = await params;
  if (!enquiryIdValid(id)) notFound();
  const query = await searchParams;
  const rawPage = typeof query.page === "string" ? query.page : "";
  const page = /^\d{1,6}$/.test(rawPage) ? Math.max(1, Number(rawPage)) : 1;
  const result = await getContact(id, { page });
  if (!result.available)
    return (
      <div>
        <p className={EYEBROW}>Kontakter</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight">Kontakt</h1>
        <section role="status" className={`${CARD} mt-6 p-6`}>
          <h2 className="font-semibold">Kontaktoplysninger kunne ikke hentes</h2>
          <p className="mt-2 text-sm text-paper/70">
            Prøv igen, eller kontrollér forbindelsen under System.
          </p>
          <Link href="/admin/system" className={`${BUTTON} mt-4`}>
            Se Systemstatus
          </Link>
        </section>
      </div>
    );
  const contact = result.contact;
  if (!contact) notFound();
  const phone = contact.phone?.replace(/[^+\d]/g, "");
  const when = longWhen(contact.lastSeen);

  return (
    <div className="space-y-6">
      <Link
        href="/admin/kontakter"
        className="inline-flex min-h-11 items-center text-sm font-medium text-paper/75 hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-300"
      >
        <ArrowLeftIcon className="mr-2 h-4 w-4" />
        Alle kontakter
      </Link>
      <header>
        <h1 className={`${PAGE_TITLE} [overflow-wrap:anywhere]`}>
          {contact.name || contact.email}
        </h1>
        {contact.company && (
          <p className="mt-2 break-words text-base text-paper/85 [overflow-wrap:anywhere]">
            {contact.company}
          </p>
        )}
      </header>
      <section
        aria-label="Kontaktoplysninger"
        className={`${CARD} grid gap-5 p-5 md:grid-cols-2 xl:grid-cols-3`}
      >
        <div>
          <h2 className="text-xs font-medium text-paper/70">E-mail</h2>
          {looksLikeEmail(contact.email) ? (
            <a
              href={`mailto:${contact.email}`}
              className="mt-1 inline-flex min-h-11 items-center break-all text-sm text-brand-200 underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-300"
            >
              {contact.email}
            </a>
          ) : (
            <p className="mt-3 break-all text-sm">{contact.email}</p>
          )}
        </div>
        {contact.phone && (
          <div>
            <h2 className="text-xs font-medium text-paper/70">Telefon</h2>
            {phone ? (
              <a
                href={`tel:${phone}`}
                className="mt-1 inline-flex min-h-11 max-w-full items-center break-all text-sm underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-300"
              >
                {contact.phone}
              </a>
            ) : (
              <p className="mt-3 text-sm">{contact.phone}</p>
            )}
          </div>
        )}
        <div>
          <h2 className="text-xs font-medium text-paper/70">Seneste henvendelse</h2>
          <p className="mt-3 text-sm">
            <time dateTime={contact.lastSeen}>{when}</time>
          </p>
        </div>
        {/* The two counts belong to the card: they stood bare on the navy
            under it, the one block on the page without a surface (round 6). */}
        <dl className="flex flex-wrap gap-x-10 gap-y-4 border-t border-white/10 pt-5 md:col-span-2 xl:col-span-3">
          <div>
            <dt className="text-xs text-paper/70">Gemte henvendelser</dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums">{contact.enquiryCount}</dd>
          </div>
          <div>
            <dt className="text-xs text-paper/70">Afventer svar</dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums text-brand-200">
              {contact.pendingCount}
            </dd>
          </div>
        </dl>
      </section>
      <section aria-labelledby="contact-messages">
        <h2 id="contact-messages" className="text-lg font-semibold">
          Henvendelser
        </h2>
        <p className="mt-2 text-sm leading-6 text-paper/70">
          Inklusive arkiverede beskeder. Status ændres først, når du åbner den enkelte besked.
        </p>
        <ul aria-label="Kontaktens henvendelser" className={`${CARD} mt-4 overflow-hidden`}>
          {result.items.map((item) => (
            <InboxRow key={item.id} enquiry={item} />
          ))}
        </ul>
      </section>
      {result.pages > 1 && (
        <nav
          aria-label="Kontaktens beskedsider"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          {result.page > 1 ? (
            <Link href={`/admin/kontakter/${id}?page=${result.page - 1}`} className={BUTTON}>
              Forrige
            </Link>
          ) : (
            <span className="text-sm text-paper/65">Forrige</span>
          )}
          <p className="text-sm tabular-nums text-paper/70">
            Side {result.page} af {result.pages}
          </p>
          {result.page < result.pages ? (
            <Link href={`/admin/kontakter/${id}?page=${result.page + 1}`} className={BUTTON}>
              Næste
            </Link>
          ) : (
            <span className="text-sm text-paper/65">Næste</span>
          )}
        </nav>
      )}
      {/* Access, portability and erasure, as the privacy policy promises
          (11 December 2026): the file and the way to the deletion. */}
      <section aria-labelledby="contact-data" className={`${CARD} p-5`} data-contact-data>
        <h2 id="contact-data" className="text-base font-semibold">
          Kontaktens data
        </h2>
        <p className="mt-2 max-w-[44em] text-sm leading-6 text-paper/70">
          Beder kunden om at se sine oplysninger, er filen alt, der er gemt fra denne adresse:
          henvendelser, svar, interne noter og historik. Læs den igennem, før du sender den.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a
            href={`/api/admin/contact-export?id=${id}`}
            download
            data-contact-export
            className={BUTTON}
          >
            Hent kontaktens data
          </a>
          {result.items[0] && (
            <Link
              href={`/admin/beskeder/${result.items[0].id}#slet`}
              className="inline-flex min-h-11 items-center px-1 text-sm font-medium text-red-200 underline decoration-red-300/40 underline-offset-4 hover:text-red-100"
            >
              Slet kontakten for altid
            </Link>
          )}
        </div>
      </section>
      <p className="max-w-[44em] text-[13px] leading-6 text-paper/70">
        Samlet efter e-mailadressen. Navn, firma og telefon er de senest indsendte.
      </p>
    </div>
  );
}
