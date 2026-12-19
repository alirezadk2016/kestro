import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";

import { AdminPageHeader, longWhen } from "@/components/admin/parts";
import PanelFrame from "@/components/admin/PanelFrame";
import PanelLanguageSwitch from "@/components/admin/PanelLanguageSwitch";
import PasswordField from "@/components/admin/PasswordField";
import QrCode from "@/components/admin/QrCode";
import { BUTTON, CARD, INPUT, PRIMARY_BUTTON } from "@/components/admin/tokens";
import {
  ACCOUNT_ACTION_LABEL,
  ADMIN_ROLES,
  IDLE_MINUTES,
  listAccounts,
  ownAccount,
  PASSWORD_MIN,
  readLog,
  ROLE_LABEL,
  ROLE_NOTE,
  SESSION_HOURS,
  startCodeSetup,
} from "@/lib/admin-accounts";
import { requireAdmin } from "@/lib/admin-auth";
import { rich } from "@/lib/panel-i18n/rich";
import { ACCOUNT_NOTE_COOKIE, INVITE_LINK_COOKIE, readAccountNote } from "@/lib/admin-cookies";
import { panelMailConfigured } from "@/lib/admin-mail";
import { dbConfigured } from "@/lib/db";
import { LOCALE, type T } from "@/lib/panel-i18n";
import { ACCOUNTS, accountSentence, passwordWords } from "@/lib/panel-i18n/accounts";
import { panelT } from "@/lib/panel-i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await panelT(ACCOUNTS);
  return { title: t("Konti og adgang") };
}
export const dynamic = "force-dynamic";

const SECTION = `${CARD} p-5 sm:p-6`;
const H2 = "text-base font-semibold text-paper";
const LEAD = "mt-1 max-w-2xl text-sm leading-6 text-paper/75";
const LABEL = "mb-1.5 block text-sm font-medium text-paper/80";
const QUIET =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-white/15 px-4 text-sm font-medium text-paper/85 transition-colors hover:bg-white/5 hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-300";

/* A time in the log and the account list, Copenhagen's clock in the
   reader's language; Danish keeps the panel's own form. */
const ADMIN_TZ = "Europe/Copenhagen";
const whenIn = (t: T, iso: string) =>
  t.lang === "da"
    ? longWhen(iso)
    : t("{date} kl. {time}", {
        date: new Intl.DateTimeFormat(LOCALE[t.lang], { dateStyle: "medium", timeZone: ADMIN_TZ }).format(
          new Date(iso),
        ),
        time: new Intl.DateTimeFormat(LOCALE[t.lang], {
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23",
          timeZone: ADMIN_TZ,
        }).format(new Date(iso)),
      });

/* A log line's detail is what the account functions wrote, in Danish: a
   name with a role, the parts of a change, a device, a backup's size. The
   known shapes are said again in the reader's language; anything else (a
   name, an address) stays as written. */
const ROLE_BY_WORD = Object.fromEntries(
  ADMIN_ROLES.map((role) => [ROLE_LABEL[role].toLowerCase(), ROLE_LABEL[role]]),
);
function detailIn(t: T, action: string, detail: string): string {
  if (t.lang === "da" || !detail) return detail;
  const lower = (text: string) => (t.lang === "en" ? text.toLowerCase() : text);
  const part = (piece: string) => {
    const role = /^rolle (.+)$/.exec(piece);
    if (role && ROLE_BY_WORD[role[1]]) return t("rolle {role}", { role: lower(t(ROLE_BY_WORD[role[1]])) });
    if (piece === "aktiveret" || piece === "deaktiveret") return t(piece);
    const name = /^navn (.+)$/.exec(piece);
    if (name) return t("navn {name}", { name: name[1] });
    return piece;
  };
  if (action === "account:created") {
    const cut = detail.lastIndexOf(", ");
    const role = cut > 0 ? ROLE_BY_WORD[detail.slice(cut + 2)] : undefined;
    return role ? t.join([detail.slice(0, cut), lower(t(role))]) : detail;
  }
  if (action === "account:changed") {
    const cut = detail.indexOf(": ");
    if (cut < 0) return detail;
    return `${detail.slice(0, cut)}: ${t.join(detail.slice(cut + 2).split(", ").map(part))}`;
  }
  if (action === "backup:downloaded") {
    const size = /^(\d+) tabeller, (\d+) rækker$/.exec(detail);
    if (size) return t("{tables} tabeller, {rows} rækker", { tables: Number(size[1]), rows: Number(size[2]) });
  }
  if (action === "signin:ok") {
    const on = /^(.+) på (.+)$/.exec(detail);
    const os = (name: string) => (name === "iPhone eller iPad" || name === "Ukendt enhed" ? t(name) : name);
    return on ? t("{browser} på {os}", { browser: on[1], os: os(on[2]) }) : os(detail);
  }
  return detail;
}

const readLink = (value: string | undefined) => {
  if (!value) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(value)) as { url?: unknown; name?: unknown };
    if (typeof parsed.url === "string" && parsed.url.includes("/api/admin/login/link?"))
      return { url: parsed.url, name: typeof parsed.name === "string" ? parsed.name : "" };
  } catch {
    return null;
  }
  return null;
};

const grouped = (secret: string) => secret.match(/.{1,4}/g)?.join(" ") ?? secret;

/*
 * Accounts and access (14 December 2026): who may open the panel, with
 * which role, and what was done in it. Everyone sees their own account;
 * only an owner sees the others and the log. It hangs off System rather
 * than the drawer: nobody opens it every week.
 */
export default async function AccountsPage() {
  await requireAdmin();
  const actor = await requireAdmin();
  const owner = actor.role === "owner";
  const jar = await cookies();
  const t = await panelT(ACCOUNTS);
  const note = readAccountNote(jar.get(ACCOUNT_NOTE_COOKIE)?.value);
  const link = owner ? readLink(jar.get(INVITE_LINK_COOKIE)?.value) : null;
  const [own, accounts, log] = await Promise.all([
    ownAccount(actor),
    owner && !actor.shared ? listAccounts(actor) : Promise.resolve([]),
    owner && !actor.shared ? readLog(actor, 80) : Promise.resolve([]),
  ]);
  const setup = own && !own.totpOn && actor.id ? await startCodeSetup(actor.id) : null;
  const mail = panelMailConfigured();

  const words = passwordWords(t);
  const roleWord = (role: keyof typeof ROLE_LABEL) =>
    t.lang === "fa" ? t(ROLE_LABEL[role]) : t(ROLE_LABEL[role]).toLowerCase();

  return (
    <PanelFrame t={t}>
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow={t("System")}
        title={t("Konti og adgang")}
        description={t(
          "Hver person har sin egen konto med adgangskode og en kode fra telefonen. Panelet logger ud efter {idle} minutter uden brug og efter {hours} timer i alt.",
          { idle: IDLE_MINUTES, hours: SESSION_HOURS },
        )}
        actions={
          <>
            {/* Only the staff section speaks English and Persian, so a
                reader in either came from there, and goes back there. */}
            {t.lang === "da" ? (
              <Link href="/admin/system" className={QUIET}>
                Til System
              </Link>
            ) : (
              <Link href="/admin/medarbejdere" className={QUIET}>
                {t("Tilbage til medarbejderne")}
              </Link>
            )}
            <PanelLanguageSwitch current={t.lang} label={t("Sprog")} />
          </>
        }
      />

      {note && (
        <p
          role={note.ok ? "status" : "alert"}
          data-account-note
          className={`rounded-lg border px-4 py-3 text-sm leading-6 ${note.ok ? "border-emerald-400/25 bg-emerald-400/[0.07] text-emerald-100" : "border-amber-400/30 bg-amber-400/[0.07] text-amber-100"}`}
        >
          {accountSentence(t, note.text, note.vars)}
        </p>
      )}

      {link && (
        <section aria-labelledby="link-title" className={`${SECTION} border-brand-400/40`}>
          <h2 id="link-title" className={H2}>
            {link.name
              ? t("Invitationslink til {name}", { name: link.name })
              : t("Invitationslink til den nye konto")}
          </h2>
          <p className={LEAD}>
            {t(
              "Giv linket til personen selv, for eksempel i en sikker besked. Det virker én gang og i syv dage, og det vises kun her i to minutter.",
            )}
          </p>
          <p
            data-invite-link
            dir="ltr"
            className="mt-3 break-all rounded-md bg-white/[0.06] px-3 py-2 text-start font-mono text-[13px] text-paper"
          >
            {link.url}
          </p>
        </section>
      )}

      {!dbConfigured && (
        <p className={`${SECTION} text-sm leading-6 text-paper/80`}>
          {t(
            "Panelet har ingen database, så der kan ikke oprettes konti. Den fælles adgangskode er den eneste vej ind.",
          )}
        </p>
      )}

      {actor.shared && dbConfigured && (
        <section aria-labelledby="first-title" className={SECTION} data-first-owner>
          <h2 id="first-title" className={H2}>
            {t("Opret din egen ejerkonto")}
          </h2>
          <p className={LEAD}>
            {t(
              "Du er logget ind med den fælles adgangskode. Når den første ejer har valgt sin adgangskode, virker den fælles ikke længere, og hver handling i panelet bærer et navn.",
            )}
          </p>
          <form method="post" action="/api/admin/konti" className="mt-4 grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="op" value="create" />
            {/* The invitation mail is written in the language on this screen. */}
            <input type="hidden" name="lang" value={t.lang} />
            <div>
              <label htmlFor="first-name" className={LABEL}>
                {t("Dit navn")}
              </label>
              <input id="first-name" name="name" required maxLength={120} className={`${INPUT} w-full`} />
            </div>
            <div>
              <label htmlFor="first-email" className={LABEL}>
                {t("Din e-mail")}
              </label>
              <input
                id="first-email"
                name="email"
                type="email"
                required
                maxLength={200}
                autoComplete="email"
                dir="ltr"
                className={`${INPUT} w-full text-start`}
              />
            </div>
            <div className="sm:col-span-2">
              <button type="submit" className={PRIMARY_BUTTON}>
                {t("Opret ejerkontoen")}
              </button>
              <p className="mt-2 text-[13px] leading-5 text-paper/70">
                {mail
                  ? t(
                      "Du får et link på e-mail. Åbn det, vælg din adgangskode, og sæt koden op på telefonen.",
                    )
                  : t(
                      "Linket vises her bagefter. Åbn det, vælg din adgangskode, og sæt koden op på telefonen.",
                    )}
              </p>
            </div>
          </form>
        </section>
      )}

      {actor.id && own && (
        <section id="min-konto" aria-labelledby="own-title" className={SECTION}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="own-title" className={H2}>
                {t("Min konto")}
              </h2>
              <p className={LEAD}>
                {t("{name}, {email}. Rolle: {role}.", {
                  name: actor.name,
                  email: actor.email ?? "",
                  role: roleWord(actor.role),
                })}{" "}
                {t.n("Du er logget ind på én enhed.", "Du er logget ind på {n} enheder.", own.sessions)}
              </p>
            </div>
            {own.sessions > 1 && (
              <form method="post" action="/api/admin/konto">
                <input type="hidden" name="op" value="elsewhere" />
                <button type="submit" className={QUIET}>
                  {t("Log ud på de andre enheder")}
                </button>
              </form>
            )}
          </div>

          {setup ? (
            <form
              method="post"
              action="/api/admin/konto"
              className="mt-5 grid gap-4 border-t border-white/10 pt-5 sm:grid-cols-[auto_minmax(0,1fr)]"
              data-own-setup
            >
              <input type="hidden" name="op" value="confirmcode" />
              <QrCode text={setup.uri} label={t("QR-kode til godkendelsesappen")} size={168} />
              <div className="min-w-0">
                <p className="text-sm leading-6 text-paper/80">
                  {rich(t("Scan koden i godkendelsesappen, eller skriv nøglen {key}. Skriv så de seks cifre."), {
                    key: (
                      <code
                        dir="ltr"
                        className="break-all rounded bg-white/10 px-1.5 py-0.5 font-mono text-[13px]"
                      >
                        {grouped(setup.secret)}
                      </code>
                    ),
                  })}
                </p>
                <label htmlFor="own-code" className={`${LABEL} mt-3`}>
                  {t("Kode fra appen")}
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    id="own-code"
                    name="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9۰-۹٠-٩ ]{6,7}"
                    maxLength={7}
                    required
                    dir="ltr"
                    className={`${INPUT} w-40 text-center font-mono tracking-[0.25em]`}
                  />
                  <button type="submit" className={PRIMARY_BUTTON}>
                    {t("Slå koden til")}
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <div className="mt-5 grid gap-6 border-t border-white/10 pt-5 lg:grid-cols-2">
              <form method="post" action="/api/admin/konto" className="space-y-3">
                <input type="hidden" name="op" value="password" />
                <h3 className="text-sm font-semibold">{t("Skift adgangskode")}</h3>
                <PasswordField
                  id="own-current"
                  name="current"
                  label={t("Nuværende adgangskode")}
                  autoComplete="current-password"
                  words={words}
                />
                <PasswordField
                  id="own-next"
                  name="next"
                  label={t("Ny adgangskode")}
                  autoComplete="new-password"
                  minLength={PASSWORD_MIN}
                  hint={t("Mindst {n} tegn.", { n: PASSWORD_MIN })}
                  words={words}
                />
                <PasswordField
                  id="own-next2"
                  name="next2"
                  label={t("Gentag den nye")}
                  autoComplete="new-password"
                  minLength={PASSWORD_MIN}
                  words={words}
                />
                <button type="submit" className={BUTTON}>
                  {t("Gem den nye adgangskode")}
                </button>
              </form>
              <form method="post" action="/api/admin/konto" className="space-y-3">
                <input type="hidden" name="op" value="newcode" />
                <h3 className="text-sm font-semibold">{t("Ny telefon")}</h3>
                <p className="text-sm leading-6 text-paper/75">
                  {t(
                    "Har du fået en ny telefon, så sæt koden op igen. Den gamle kode holder op med at virke med det samme.",
                  )}
                </p>
                <label className="flex min-h-11 items-start gap-3 text-sm leading-6">
                  <input type="checkbox" name="confirm" required className="check mt-0.5" />
                  {t("Jeg har den nye telefon ved hånden.")}
                </label>
                <button type="submit" className={QUIET}>
                  {t("Sæt en ny kode op")}
                </button>
              </form>
            </div>
          )}
        </section>
      )}

      {owner && !actor.shared && dbConfigured && (
        <section id="konti" aria-labelledby="accounts-title" className={SECTION}>
          <h2 id="accounts-title" className={H2}>
            {t("Konti")}
          </h2>
          <p className={LEAD}>
            {t("En ændret rolle eller en slukket konto logger personen ud med det samme.")}
          </p>
          <ul className="mt-4 divide-y divide-white/10 border-y border-white/10" data-accounts>
            {accounts.map((account) => (
              <li key={account.id} className="py-4" data-account={account.email}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h3 className="min-w-0 text-sm font-semibold [overflow-wrap:anywhere]">
                    {account.name}
                    {account.id === actor.id && (
                      <span className="font-normal text-paper/70"> {t("(dig)")}</span>
                    )}
                  </h3>
                  <p className="text-[13px] text-paper/70">
                    {!account.active
                      ? t("Slukket")
                      : !account.hasPassword
                        ? t("Inviteret, ikke logget ind endnu")
                        : !account.totpOn
                          ? t("Mangler kode på telefonen")
                          : account.lastLoginAt
                            ? t("Sidst logget ind {when}", { when: whenIn(t, account.lastLoginAt) })
                            : t("Aldrig logget ind")}
                  </p>
                </div>
                <p className="mt-0.5 text-[13px] text-paper/75 [overflow-wrap:anywhere]">
                  {t.join([account.email, roleWord(account.role)])}
                </p>
                {account.id !== actor.id && (
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    <form method="post" action="/api/admin/konti" className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="op" value="update" />
                      <input type="hidden" name="id" value={account.id} />
                      <div>
                        <label htmlFor={`role-${account.id}`} className="sr-only">
                          {t("Rolle for {name}", { name: account.name })}
                        </label>
                        <select
                          id={`role-${account.id}`}
                          name="role"
                          defaultValue={account.role}
                          className={INPUT}
                        >
                          {ADMIN_ROLES.map((role) => (
                            <option key={role} value={role}>
                              {t(ROLE_LABEL[role])}
                            </option>
                          ))}
                        </select>
                      </div>
                      <label className="inline-flex min-h-11 items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          name="active"
                          defaultChecked={account.active}
                          className="check"
                        />
                        {t("Aktiv")}
                      </label>
                      <input type="hidden" name="active-present" value="1" />
                      <button type="submit" className={BUTTON}>
                        {t("Gem")}
                      </button>
                    </form>
                    {account.active && account.totpOn && (
                      <form method="post" action="/api/admin/konti">
                        <input type="hidden" name="op" value="resetcode" />
                        <input type="hidden" name="id" value={account.id} />
                        <button type="submit" className={QUIET}>
                          {t("Nulstil kode")}
                        </button>
                      </form>
                    )}
                    {account.active && !account.hasPassword && (
                      <form method="post" action="/api/admin/konti">
                        <input type="hidden" name="op" value="reinvite" />
                        <input type="hidden" name="id" value={account.id} />
                        <input type="hidden" name="email" value={account.email} />
                        <input type="hidden" name="name" value={account.name} />
                        <button type="submit" className={QUIET}>
                          {t("Send invitationen igen")}
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>

          <form
            method="post"
            action="/api/admin/konti"
            className="mt-6 grid gap-4 sm:grid-cols-2"
            data-new-account
          >
            <input type="hidden" name="op" value="create" />
            <h3 className="text-sm font-semibold sm:col-span-2">{t("Ny konto")}</h3>
            <div>
              <label htmlFor="new-name" className={LABEL}>
                {t("Navn")}
              </label>
              <input id="new-name" name="name" required maxLength={120} className={`${INPUT} w-full`} />
            </div>
            <div>
              <label htmlFor="new-email" className={LABEL}>
                {t("E-mail")}
              </label>
              <input
                id="new-email"
                name="email"
                type="email"
                required
                maxLength={200}
                dir="ltr"
                className={`${INPUT} w-full text-start`}
              />
            </div>
            <fieldset className="sm:col-span-2">
              <legend className={LABEL}>{t("Rolle")}</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {ADMIN_ROLES.map((role) => (
                  <label
                    key={role}
                    className="flex min-h-11 items-start gap-3 rounded-lg border border-white/10 p-3 text-sm has-[:checked]:border-brand-400/60 has-[:checked]:bg-brand-500/[0.08]"
                  >
                    <input
                      type="radio"
                      name="role"
                      value={role}
                      defaultChecked={role === "office"}
                      className="radio mt-0.5"
                    />
                    <span>
                      <span className="block font-medium">{t(ROLE_LABEL[role])}</span>
                      <span className="block text-[13px] leading-5 text-paper/75">
                        {t(ROLE_NOTE[role])}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="sm:col-span-2">
              <button type="submit" className={PRIMARY_BUTTON}>
                {t("Opret og send invitation")}
              </button>
              {!mail && (
                <p className="mt-2 text-[13px] leading-5 text-paper/70">
                  {t("Mail er ikke sat op, så invitationslinket vises her i to minutter.")}
                </p>
              )}
            </div>
          </form>
        </section>
      )}

      {owner && !actor.shared && dbConfigured && (
        <section aria-labelledby="log-title" className={SECTION} data-admin-log>
          <h2 id="log-title" className={H2}>
            {t("Hvem gjorde hvad")}
          </h2>
          <p className={LEAD}>
            {t(
              "Log ind, konti og backup. Ændringer på beskeder og medarbejdere står ved den besked eller medarbejder, de hører til, med navnet på den, der lavede dem.",
            )}
          </p>
          {log.length === 0 ? (
            <p className="mt-4 text-sm text-paper/75">{t("Intet logget endnu.")}</p>
          ) : (
            <ol className="mt-4 divide-y divide-white/[0.07]">
              {log.map((line) => (
                <li
                  key={line.id}
                  className="grid gap-x-4 gap-y-0.5 py-2.5 text-sm sm:grid-cols-[11rem_minmax(0,1fr)]"
                >
                  <time dateTime={line.at} className="tabular-nums text-paper/70">
                    {whenIn(t, line.at)}
                  </time>
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    <bdi className="font-medium">
                      {/* The shared login is logged under the panel's own
                          words for it, not a person's name. */}
                      {line.actorName === "Fælles adgangskode" ? t("Fælles adgangskode") : line.actorName}
                    </bdi>{" "}
                    <span className="text-paper/80">
                      {ACCOUNT_ACTION_LABEL[line.action]
                        ? t.lang === "fa"
                          ? t(ACCOUNT_ACTION_LABEL[line.action])
                          : t(ACCOUNT_ACTION_LABEL[line.action]).toLowerCase()
                        : line.action}
                    </span>
                    {line.detail && (
                      <span className="text-paper/70">
                        {t.lang === "fa" ? "؛ " : ": "}
                        {detailIn(t, line.action, line.detail)}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
    </div>
    </PanelFrame>
  );
}
