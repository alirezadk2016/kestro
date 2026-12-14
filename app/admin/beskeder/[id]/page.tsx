import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import {
  AlertIcon,
  ArchiveIcon,
  ArrowLeftIcon,
  CheckIcon,
  ChevronDownIcon,
} from "@/components/admin/icons";
import { longWhen } from "@/components/admin/parts";
import { INBOX_SOURCE } from "@/components/admin/InboxRow";
import MessageReplyForm from "@/components/admin/MessageReplyForm";
import MessageNoteForm from "@/components/admin/MessageNoteForm";
import MessageReadReceipt from "@/components/admin/MessageReadReceipt";
import MessageFollowUpForm from "@/components/admin/MessageFollowUpForm";
import { BUTTON, CARD, INPUT, PRIMARY_BUTTON } from "@/components/admin/tokens";
import QuoteForm from "@/components/admin/QuoteForm";
import { MAIL_ERROR_COOKIE, requireAdmin } from "@/lib/admin-auth";
import { roleAtLeast } from "@/lib/admin-accounts";
import { enquiryIdValid } from "@/lib/admin-form";
import { replyInEnglish } from "@/lib/admin-reply";
import { fillTemplate, listQuotes, listTemplates, quoteTotals, STAGE_LABEL, type Stage } from "@/lib/sales-db";
import { CONTACT_LIMITS } from "@/lib/contact";
import { company } from "@/lib/company";
import {
  countNew,
  getEnquiry,
  listEnquiryEvents,
  setEnquiryStatus,
  type EnquiryEvent,
  type EnquiryStatus,
} from "@/lib/db";
import { looksLikeEmail } from "@/lib/mail-safe";

export const metadata: Metadata = { title: "Besked" };
export const dynamic = "force-dynamic";

const when = (iso: string) => longWhen(iso, "long");
const STATUS: Record<EnquiryStatus, string> = {
  new: "Ny",
  read: "Læst",
  replied: "Besvaret",
  archived: "Arkiveret",
};
const secondaryButton = `${BUTTON} w-full`;

/* The form a message came from, in words (14 December 2026): "Sendt fra
   /kontakt" was a path, not a place. */
const FORMS: Record<string, string> = {
  "": "Forsiden",
  kontakt: "Kontaktsiden",
  contact: "Kontaktsiden",
  tilbud: "Tilbudsformularen",
  "get-a-quote": "Tilbudsformularen",
  "saelg-til-os": "Sælg til os",
  "sell-to-us": "Sælg til os",
  reparation: "Reparation",
  repair: "Reparation",
  flaadeloesninger: "Flådeløsninger",
  "fleet-solutions": "Flådeløsninger",
};
const pageLabel = (page: string) => {
  const english = /^\/en(?:\/|$)/.test(page);
  const path = page.replace(/^\/en(?=\/|$)/, "").replace(/^\/|\/$/g, "").split("?")[0];
  const named = FORMS[path] ?? (path.startsWith("modeller/") ? "En modelside" : null);
  return named ? `${named}${english ? ", engelsk" : ""}` : page;
};
const kroner = (ore: number) =>
  `${(ore / 100).toLocaleString("da-DK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kr.`;

export default async function EnquiryPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    fejl?: string;
    sendt?: string;
    lagring?: string;
    result?: string;
    note?: string;
    handling?: string;
    followup?: string;
    kontakt?: string;
  }>;
}) {
  // The layout is not the boundary: RSC can ask for this segment directly.
  await requireAdmin();
  const actor = await requireAdmin();
  const canWrite = roleAtLeast(actor.role, "office");

  const params = await props.params;
  const searchParams = await props.searchParams;
  if (!enquiryIdValid(params.id)) notFound();
  const enquiry = await getEnquiry(params.id);
  if (!enquiry) notFound();

  // Looking at an existing reply or an archived message never changes its state.
  const readSaved = enquiry.status === "new" ? await setEnquiryStatus(enquiry.id, "read") : true;
  /* Both after the status is saved, and independent of each other: asked at once. */
  const [unread, events, templates, quotes] = await Promise.all([
    enquiry.status === "new" && readSaved ? countNew() : Promise.resolve(undefined),
    listEnquiryEvents(enquiry.id),
    listTemplates(),
    listQuotes(enquiry.id),
  ]);
  const status = enquiry.status === "new" && readSaved ? "read" : enquiry.status;
  const key =
    searchParams.sendt === "1"
      ? "sendt"
      : searchParams.fejl === "mail"
        ? "mail"
        : searchParams.fejl === "send"
          ? "send"
          : searchParams.fejl === "ukendt"
            ? "ukendt"
            : null;
  const reason =
    key === "send" || key === "ukendt"
      ? (await cookies()).get(MAIL_ERROR_COOKIE)?.value
      : undefined;
  const recordFailed = key === "sendt" && searchParams.lagring === "fejl";
  const mailReady = Boolean(process.env.RESEND_API_KEY);
  const replyTo = process.env.CONTACT_TO ?? company.email;
  const safePhone = enquiry.phone?.replace(/[^+\d]/g, "") ?? "";
  const english = replyInEnglish(enquiry);
  const stage = (enquiry.stage ?? "lead") as Stage;
  const dealOre = enquiry.deal_ore === null || enquiry.deal_ore === undefined ? null : Number(enquiry.deal_ore);
  const person = { name: enquiry.name, company: enquiry.company };
  const filled = templates.map((template) => ({
    id: template.id,
    label: template.label,
    da: fillTemplate(template.body_da, person),
    en: fillTemplate(template.body_en, person),
  }));
  const quoteOutcome = (searchParams as Record<string, string | undefined>).tilbud ?? null;
  const quoteReason = (searchParams as Record<string, string | undefined>).grund ?? "";
  const contactOutcome = ["rettet", "uaendret", "ugyldig", "fejl"].includes(
    searchParams.kontakt ?? "",
  )
    ? searchParams.kontakt
    : null;

  return (
    <div>
      <MessageReadReceipt unread={unread} />
      <Link
        href="/admin/beskeder"
        className="inline-flex min-h-[44px] items-center gap-2 text-sm text-paper/75 transition hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-300"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Alle beskeder
      </Link>

      {key && (
        <div
          role={key === "sendt" && !recordFailed ? "status" : "alert"}
          className={`mt-5 flex items-start gap-3 rounded-xl border px-4 py-4 text-sm leading-6 ${key === "sendt" && !recordFailed ? "border-emerald-400/25 bg-emerald-400/[0.07] text-emerald-100" : recordFailed || key === "ukendt" ? "border-amber-400/25 bg-amber-400/[0.07] text-amber-100" : "border-red-400/25 bg-red-400/[0.07] text-red-100"}`}
        >
          {key === "sendt" && !recordFailed ? (
            <CheckIcon className="mt-0.5 h-4 w-4 flex-none" />
          ) : (
            <AlertIcon className="mt-0.5 h-4 w-4 flex-none" />
          )}
          <p>
            {recordFailed
              ? "Svaret er sendt som e-mail, men kunne ikke gemmes i beskedarkivet. Send ikke samme svar igen. Kontrollér databaseforbindelsen under System."
              : key === "sendt"
                ? "Svaret er sendt og gemt."
                : key === "ukendt"
                  ? "Afsendelsen kunne ikke bekræftes. Mailudbyderen kan have modtaget svaret. Kontrollér leveringen hos mailudbyderen, før du sender igen."
                  : key === "mail"
                    ? "Svaret blev ikke sendt. Mailafsendelse er ikke konfigureret på denne deployment."
                    : "Svaret blev ikke sendt."}
            {reason && <span className="mt-1 block">{reason}</span>}
          </p>
        </div>
      )}
      {contactOutcome && (
        <p
          role={contactOutcome === "rettet" || contactOutcome === "uaendret" ? "status" : "alert"}
          data-contact-outcome={contactOutcome}
          className={`mt-5 rounded-lg border p-4 text-sm leading-6 ${contactOutcome === "rettet" || contactOutcome === "uaendret" ? "border-emerald-400/25 bg-emerald-400/[0.07] text-emerald-100" : "border-amber-400/25 bg-amber-400/[0.07] text-amber-100"}`}
        >
          {contactOutcome === "rettet"
            ? "Kontaktoplysningerne er rettet. Rettelsen står i historikken."
            : contactOutcome === "uaendret"
              ? "Intet blev ændret: oplysningerne var de samme."
              : contactOutcome === "ugyldig"
                ? "Rettelsen blev ikke gemt. Navnet skal udfyldes, og e-mailen skal være én gyldig adresse."
                : "Rettelsen kunne ikke gemmes. Prøv igen, eller kontrollér forbindelsen under System."}
        </p>
      )}
      {quoteOutcome && (
        <p
          role={quoteOutcome === "oprettet" || quoteOutcome === "sendt" ? "status" : "alert"}
          data-quote-outcome={quoteOutcome}
          className={`mt-5 rounded-lg border p-4 text-sm leading-6 ${quoteOutcome === "oprettet" || quoteOutcome === "sendt" ? "border-emerald-400/25 bg-emerald-400/[0.07] text-emerald-100" : "border-amber-400/25 bg-amber-400/[0.07] text-amber-100"}`}
        >
          {quoteOutcome === "oprettet"
            ? "Tilbuddet er oprettet. Se PDF'en, og send den, når den er rigtig."
            : quoteOutcome === "sendt"
              ? "Tilbuddet er sendt til kunden som PDF."
              : quoteOutcome === "mail"
                ? "Tilbuddet blev ikke sendt: mailafsendelse er ikke sat op. Hent PDF'en, og send den selv."
                : quoteOutcome === "adresse"
                  ? "Tilbuddet blev ikke sendt: kundens e-mailadresse er ikke gyldig."
                  : quoteOutcome === "sendefejl"
                    ? "Mailudbyderen tog ikke imod tilbuddet. Prøv igen om lidt."
                    : quoteReason
                      ? `Tilbuddet blev ikke oprettet. ${quoteReason.slice(0, 160)}`
                      : "Tilbuddet kunne ikke gemmes. Prøv igen."}
        </p>
      )}
      {searchParams.result === "restored" && (
        <p
          role="status"
          className="mt-5 rounded-lg border border-emerald-400/25 bg-emerald-400/[0.07] p-4 text-sm text-emerald-100"
        >
          Beskeden er flyttet tilbage til aktive beskeder.
        </p>
      )}
      {searchParams.handling === "fejl" && (
        <p
          role="alert"
          className="mt-5 rounded-lg border border-amber-400/25 bg-amber-400/[0.07] p-4 text-sm leading-6 text-amber-100"
        >
          Beskedens status kunne ikke gemmes. Prøv igen, eller kontrollér forbindelsen under System.
        </p>
      )}
      {!readSaved && (
        <p
          role="alert"
          className="mt-5 rounded-lg border border-amber-400/25 bg-amber-400/[0.07] p-4 text-sm leading-6 text-amber-100"
        >
          Beskeden kunne ikke markeres som læst. Indholdet vises, men status er uændret.
        </p>
      )}

      <header className="mt-6 border-b border-white/10 pb-6">
        <div className="flex flex-wrap items-center gap-2 text-xs text-paper/75">
          <span className="rounded-md border border-white/15 px-2.5 py-1">
            {INBOX_SOURCE[enquiry.source] ?? "Kontakt"}
          </span>
          <span
            className={`rounded-md px-2.5 py-1 font-semibold ${status === "replied" ? "bg-emerald-400/15 text-emerald-200" : status === "new" ? "bg-brand-500/20 text-brand-200" : "bg-white/10 text-paper/80"}`}
          >
            {STATUS[status]}
          </span>
          {english && (
            <span className="rounded-md border border-white/15 px-2.5 py-1">Svar på engelsk</span>
          )}
          <span
            data-stage={stage}
            className={`rounded-md px-2.5 py-1 ${stage === "won" ? "bg-emerald-400/15 text-emerald-200" : stage === "lost" ? "bg-white/10 text-paper/75" : "border border-white/15"}`}
          >
            {STAGE_LABEL[stage]}
            {dealOre !== null && `, ${kroner(dealOre)}`}
          </span>
        </div>
        <h1 className="mt-3 break-words font-display text-[1.75rem] font-extrabold tracking-tight [overflow-wrap:anywhere]">
          {enquiry.name}
        </h1>
        {enquiry.subject && (
          <p className="mt-2 break-words text-base leading-6 text-paper/85 [overflow-wrap:anywhere]">
            {enquiry.subject}
          </p>
        )}
        <p className="mt-2 text-[13px] leading-5 text-paper/70">
          Modtaget <time dateTime={enquiry.created_at}>{when(enquiry.created_at)}</time>
        </p>
        {/* Who to reach, under the name on a phone (14 December 2026): the
            contact card came after the reply and the history there. */}
        <p className="mt-2 flex flex-wrap gap-x-4 text-sm xl:hidden" data-contact-line>
          {enquiry.company && (
            <span className="min-w-0 text-paper/85 [overflow-wrap:anywhere]">{enquiry.company}</span>
          )}
          {looksLikeEmail(enquiry.email) && (
            <a
              href={`mailto:${enquiry.email}`}
              className="inline-flex min-h-11 min-w-0 items-center break-all text-brand-200 underline decoration-brand-300/40 underline-offset-4"
            >
              {enquiry.email}
            </a>
          )}
        </p>
        {/* The things done with a message, at the top: on a phone an even
            grid of large targets, the reply first; "Ring op" when the
            customer left a number. */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-3">
          {safePhone.length >= 8 && (
            <a href={`tel:${safePhone}`} className={`${PRIMARY_BUTTON} text-sm`}>
              Ring op
            </a>
          )}
          <Link
            href={`/admin/kontakter/${enquiry.id}`}
            prefetch={false}
            className={`${BUTTON} text-sm`}
          >
            Samlet kontakt
          </Link>
          <a href="#message-actions" className={`${BUTTON} text-sm xl:hidden`}>
            Detaljer
          </a>
        </div>
      </header>

      <div className="mt-7 grid min-w-0 items-start gap-7 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-7">
          <section aria-labelledby="message-heading" className={`${CARD} p-5 sm:p-6`}>
            <h2 id="message-heading" className="text-base font-semibold">
              Kundens besked
            </h2>
            <p className="mt-4 whitespace-pre-wrap break-words text-[15px] leading-7 text-paper/90 [overflow-wrap:anywhere]">
              {enquiry.message}
            </p>
          </section>

          {enquiry.mail_error && (
            <p className="flex items-start gap-3 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] p-5 text-sm leading-6 text-amber-100">
              <AlertIcon className="mt-0.5 h-4 w-4 flex-none text-amber-300" />
              <span>
                Beskeden er gemt her, men mailkopien til {replyTo} blev ikke sendt. Årsag:{" "}
                <span className="break-words">{enquiry.mail_error}</span>
              </span>
            </p>
          )}

          {enquiry.reply_body && (
            <section
              aria-labelledby="last-reply-heading"
              className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.035] p-5 sm:p-6"
            >
              <h2
                id="last-reply-heading"
                className="flex items-center gap-2 text-base font-semibold"
              >
                <CheckIcon className="h-4 w-4 text-emerald-200" />
                Seneste sendte svar
              </h2>
              {enquiry.replied_at && (
                <p className="mt-2 text-xs leading-5 text-paper/70">
                  <time dateTime={enquiry.replied_at}>{when(enquiry.replied_at)}</time>
                </p>
              )}
              <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-paper/85 [overflow-wrap:anywhere]">
                {enquiry.reply_body}
              </p>
            </section>
          )}

          <section aria-labelledby="reply-heading" className={`${CARD} p-5 sm:p-6`}>
            <h2 id="reply-heading" className="text-base font-semibold">
              {enquiry.reply_body ? "Følg op" : "Skriv et svar"}
            </h2>
            {!looksLikeEmail(enquiry.email) && (
              <p role="alert" className="mt-4 text-sm leading-6 text-amber-100">
                Den gemte e-mailadresse er ikke gyldig.{" "}
                <a href="#ret-kontakt" className="underline underline-offset-4">
                  Ret adressen under Kontakt
                </a>
                , før du sender et svar.
              </p>
            )}
            <MessageReplyForm
              id={enquiry.id}
              name={enquiry.name}
              email={enquiry.email}
              mailReady={mailReady}
              english={english}
              templates={filled}
              draft={enquiry.reply_draft ?? ""}
              draftAt={enquiry.reply_draft_at ? new Date(enquiry.reply_draft_at).toISOString() : null}
              canWrite={canWrite}
            />
            <p className="mt-4 break-words text-[13px] leading-5 text-paper/65">
              Kundens svar på din e-mail lander i {replyTo}. Panelet viser det senest sendte svar.
            </p>
          </section>

          <section
            id="tilbud"
            aria-labelledby="quote-heading"
            className={`${CARD} scroll-mt-6 p-5 sm:p-6`}
          >
            <h2 id="quote-heading" className="text-base font-semibold">
              Tilbud
            </h2>
            {quotes.length > 0 ? (
              <ul className="mt-4 divide-y divide-white/[0.08] border-y border-white/[0.08]" data-quotes>
                {quotes.map((quote) => (
                  <li
                    key={quote.id}
                    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold tabular-nums">
                        {quote.number}, {kroner(quoteTotals(quote.lines).gross)} med moms
                      </p>
                      <p className="text-[13px] leading-5 text-paper/70">
                        {quote.lines.length} {quote.lines.length === 1 ? "linje" : "linjer"},{" "}
                        {quote.lang === "en" ? "engelsk" : "dansk"}, oprettet{" "}
                        {when(quote.createdAt)}
                        {quote.createdBy && ` af ${quote.createdBy}`}.{" "}
                        {quote.sentAt ? `Sendt ${when(quote.sentAt)}.` : "Ikke sendt endnu."}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={`/api/admin/tilbud/pdf?id=${quote.id}`}
                        target="_blank"
                        rel="noopener"
                        className={BUTTON}
                      >
                        Se PDF
                      </a>
                      {canWrite && (
                        <form method="post" action="/api/admin/tilbud">
                          <input type="hidden" name="op" value="send" />
                          <input type="hidden" name="id" value={enquiry.id} />
                          <input type="hidden" name="quote" value={quote.id} />
                          <button
                            type="submit"
                            className={quote.sentAt ? BUTTON : PRIMARY_BUTTON}
                            disabled={!mailReady}
                          >
                            {quote.sentAt ? "Send igen" : "Send til kunden"}
                          </button>
                        </form>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm leading-6 text-paper/75">
                Intet tilbud til denne henvendelse endnu.
              </p>
            )}
            {canWrite && (
              <details className="group mt-3" open={quoteOutcome === "fejl" || undefined}>
                <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-brand-200 hover:text-paper [&::-webkit-details-marker]:hidden">
                  Nyt tilbud
                  <ChevronDownIcon className="h-4 w-4 transition-transform group-open:rotate-180" />
                </summary>
                <QuoteForm id={enquiry.id} english={english} />
              </details>
            )}
          </section>

          <section aria-labelledby="history-heading" className={`${CARD} p-5 sm:p-6`}>
            <h2 id="history-heading" className="text-base font-semibold">
              Historik
            </h2>
            {!events.available ? (
              <p role="status" className="mt-3 text-sm leading-6 text-amber-100">
                Historikken kunne ikke hentes. Det betyder ikke, at der ingen ændringer er.
              </p>
            ) : events.items.length ? (
              <>
                <EventList items={events.items.slice(0, 5)} />
                {events.items.length > 5 && (
                  <details className="mt-3">
                    <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-brand-200">
                      Vis {events.items.length - 5} ældre
                    </summary>
                    <EventList items={events.items.slice(5)} />
                  </details>
                )}
                <p className="mt-4 text-[13px] leading-5 text-paper/65">
                  Op til 20 registrerede ændringer. Tidligere handlinger er ikke rekonstrueret.
                </p>
              </>
            ) : (
              <p className="mt-3 text-sm leading-6 text-paper/70">
                Ingen registrerede ændringer endnu. Tidligere handlinger er ikke rekonstrueret.
              </p>
            )}
          </section>
        </div>

        {/* One panel, four sections. They were four separate cards with four
            frames, so the column read as a stack of forms; the hairlines now
            say "one customer, four things you can do". */}
        <aside
          id="message-actions"
          className={`${CARD} min-w-0 scroll-mt-6 divide-y divide-white/[0.08] overflow-hidden`}
          aria-label="Kontakt og håndtering"
        >
          <section className="p-5">
            <h2 className="text-base font-semibold">Kontakt</h2>
            <dl className="mt-4 space-y-4 text-sm">
              <div>
                <dt className="text-xs text-paper/65">E-mail</dt>
                <dd className="mt-1 break-words">
                  {looksLikeEmail(enquiry.email) ? (
                    <a
                      href={`mailto:${enquiry.email}`}
                      className="inline-flex min-h-[44px] max-w-full items-center break-all text-brand-200 underline decoration-brand-300/40 underline-offset-4 hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-300"
                    >
                      {enquiry.email}
                    </a>
                  ) : (
                    enquiry.email
                  )}
                </dd>
              </div>
              {enquiry.phone && (
                <div>
                  <dt className="text-xs text-paper/65">Telefon</dt>
                  <dd className="mt-1 break-words">
                    {safePhone ? (
                      <a
                        href={`tel:${safePhone}`}
                        className="inline-flex min-h-[44px] items-center text-paper/90 underline decoration-white/25 underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-300"
                      >
                        {enquiry.phone}
                      </a>
                    ) : (
                      enquiry.phone
                    )}
                  </dd>
                </div>
              )}
              {enquiry.company && (
                <div>
                  <dt className="text-xs text-paper/65">Virksomhed</dt>
                  <dd className="mt-2 break-words text-paper/90 [overflow-wrap:anywhere]">
                    {enquiry.company}
                  </dd>
                </div>
              )}
              {enquiry.page && (
                <div>
                  <dt className="text-xs text-paper/65">Sendt fra</dt>
                  <dd className="mt-2 break-words text-paper/80 [overflow-wrap:anywhere]">
                    {pageLabel(enquiry.page)}
                  </dd>
                </div>
              )}
            </dl>
            {/* Correction, as the privacy policy promises (11 December 2026).
                A mistyped address left a reply with nowhere to go. */}
            <details
              id="ret-kontakt"
              data-contact-edit
              open={contactOutcome === "ugyldig" || contactOutcome === "fejl"}
              className="group mt-4 scroll-mt-6"
            >
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium text-brand-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-300 [&::-webkit-details-marker]:hidden">
                Ret kontaktoplysninger
                <ChevronDownIcon className="h-4 w-4 transition group-open:rotate-180" />
              </summary>
              <form action="/api/admin/contact-details" method="post" className="mt-3 space-y-3">
                <input type="hidden" name="id" value={enquiry.id} />
                {(
                  [
                    ["name", "Navn", "text", enquiry.name, true],
                    ["company", "Virksomhed", "text", enquiry.company ?? "", false],
                    ["email", "E-mail", "email", enquiry.email, true],
                    ["phone", "Telefon", "tel", enquiry.phone ?? "", false],
                  ] as const
                ).map(([field, label, type, value, required]) => (
                  <div key={field}>
                    <label
                      htmlFor={`contact-${field}`}
                      className="block text-xs font-medium text-paper/75"
                    >
                      {label}
                    </label>
                    <input
                      id={`contact-${field}`}
                      name={field}
                      type={type}
                      defaultValue={value}
                      required={required}
                      maxLength={CONTACT_LIMITS[field]}
                      autoComplete="off"
                      className={`${INPUT} mt-1 w-full`}
                    />
                  </div>
                ))}
                <p className="text-[13px] leading-5 text-paper/65">
                  Ændrer du e-mailen, hører henvendelsen derefter til den kontakt, adressen
                  tilhører.
                </p>
                <button data-contact-save className={secondaryButton}>
                  Gem rettelsen
                </button>
              </form>
            </details>
          </section>

          <section className="p-5">
            <h2 className="text-base font-semibold">Sag og opfølgning</h2>
            {status === "archived" && (
              <p className="mt-2 text-[13px] leading-5 text-paper/70">
                Beskeden er i arkiv og er udeladt af opfølgningskøen. Dato og prioritet bevares ved
                genåbning.
              </p>
            )}
            <MessageFollowUpForm
              id={enquiry.id}
              initialPriority={enquiry.priority}
              initialDate={enquiry.follow_up_on}
              initialStage={stage}
              initialDeal={dealOre === null ? "" : (dealOre / 100).toLocaleString("da-DK", { maximumFractionDigits: 2 })}
              outcome={
                searchParams.followup === "saved" || searchParams.followup === "error"
                  ? searchParams.followup
                  : undefined
              }
            />
          </section>

          <section className="p-5">
            <h2 className="text-base font-semibold">Håndtering</h2>
            {status === "archived" ? (
              <form action="/api/admin/status" method="post" className="mt-4">
                <input type="hidden" name="id" value={enquiry.id} />
                <input type="hidden" name="status" value="read" />
                <button className={secondaryButton}>Flyt til aktive</button>
                <p className="mt-3 text-[13px] leading-5 text-paper/65">
                  Beskeden og det seneste svar bevares.
                </p>
              </form>
            ) : (
              <div className="mt-4 space-y-2">
                <form action="/api/admin/status" method="post">
                  <input type="hidden" name="id" value={enquiry.id} />
                  <input type="hidden" name="status" value="new" />
                  <button className={secondaryButton}>Markér som ulæst</button>
                </form>
                <form action="/api/admin/archive" method="post">
                  <input type="hidden" name="id" value={enquiry.id} />
                  <button className={secondaryButton}>
                    <ArchiveIcon className="h-4 w-4" />
                    Arkivér besked
                  </button>
                </form>
                <p className="pt-1 text-[13px] leading-5 text-paper/65">
                  Arkiverede beskeder kan altid findes og genåbnes fra indbakken.
                </p>
              </div>
            )}
          </section>

          <section className="p-5">
            <h2 className="text-base font-semibold">Intern note</h2>
            <p id="note-help" className="mt-2 text-[13px] leading-5 text-paper/70">
              Kun til administrationen. Noten sendes ikke til kunden.
            </p>
            <MessageNoteForm
              id={enquiry.id}
              initialNote={enquiry.internal_note ?? ""}
              outcome={
                searchParams.note === "saved" || searchParams.note === "error"
                  ? searchParams.note
                  : undefined
              }
            />
          </section>

          {/* Deleting for good stands apart from the everyday actions
              (14 December 2026), and only an owner sees it. */}
          {actor.role === "owner" && (
            <section className="bg-red-500/[0.03] p-5" aria-label="Slet for altid">
            {/* Deleted for good (11 December 2026): a request to be forgotten,
                or spam. Folded away and confirmed, so it is never one tap. */}
            <details
              id="slet"
              className="group"
              open={["bekraeft", "slet_fejl"].includes(searchParams.handling ?? "") || undefined}
              data-delete
            >
              <summary className="inline-flex min-h-[44px] cursor-pointer list-none items-center gap-2 text-sm font-medium text-paper/80 hover:text-paper [&::-webkit-details-marker]:hidden">
                Slet permanent
                <ChevronDownIcon className="h-4 w-4 transition-transform group-open:rotate-180" />
              </summary>
              <form action="/api/admin/delete" method="post" className="mt-2 space-y-3">
                <input type="hidden" name="id" value={enquiry.id} />
                <p className="text-[13px] leading-5 text-paper/70">
                  Til en anmodning om sletning eller spam. Det kan ikke fortrydes; vil du kunne
                  finde beskeden igen, så arkivér den. Kopier i jeres e-mail slettes ikke herfra.
                </p>
                <fieldset className="space-y-1 text-sm">
                  <legend className="sr-only">Hvad skal slettes?</legend>
                  <label className="flex min-h-[44px] items-center gap-2">
                    <input
                      type="radio"
                      name="scope"
                      value="enquiry"
                      defaultChecked
                      className="radio radio-danger"
                    />
                    Kun denne henvendelse
                  </label>
                  <label className="flex min-h-[44px] items-center gap-2">
                    <input
                      type="radio"
                      name="scope"
                      value="contact"
                      className="radio radio-danger"
                    />
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      Alle henvendelser fra {enquiry.email.trim()}
                    </span>
                  </label>
                </fieldset>
                <label className="flex min-h-[44px] items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="confirm"
                    required
                    className="check check-danger mt-0.5"
                  />
                  Jeg forstår, at det ikke kan fortrydes.
                </label>
                {searchParams.handling === "bekraeft" && (
                  <p role="alert" className="text-[13px] leading-5 text-amber-100">
                    Sæt hak, før du sletter.
                  </p>
                )}
                {searchParams.handling === "slet_fejl" && (
                  <p role="alert" className="text-[13px] leading-5 text-amber-100">
                    Sletningen kunne ikke gennemføres. Intet er slettet; prøv igen, eller kontrollér
                    forbindelsen under System.
                  </p>
                )}
                <button
                  className={`${secondaryButton} border-red-400/40 text-red-100 hover:border-red-300/70`}
                  data-delete-submit
                >
                  Slet permanent
                </button>
              </form>
            </details>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

const EVENT_TITLE: Record<EnquiryEvent["kind"], string> = {
  status: "Status",
  note: "Intern note",
  follow_up: "Opfølgning",
  reply: "Sendt svar",
  contact: "Kontakt rettet",
  stage: "Salgstrin",
  quote: "Tilbud",
};

/** The history's lines: what, when, by whom (14 December 2026) and the detail. */
function EventList({ items }: { items: EnquiryEvent[] }) {
  return (
    <ol className="mt-3 space-y-4 border-l border-white/15 pl-4">
      {items.map((event) => (
        <li key={event.id}>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <h3 className="text-sm font-semibold">{EVENT_TITLE[event.kind]}</h3>
            <span className="text-[13px] text-paper/70">
              <time dateTime={event.created_at}>{when(event.created_at)}</time>
              {event.actor && <span>, {event.actor}</span>}
            </span>
          </div>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-paper/80 [overflow-wrap:anywhere]">
            {event.detail}
          </p>
        </li>
      ))}
    </ol>
  );
}
