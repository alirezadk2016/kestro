import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";

import { AdminPageHeader, longWhen } from "@/components/admin/parts";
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
import { ACCOUNT_NOTE_COOKIE, INVITE_LINK_COOKIE } from "@/lib/admin-cookies";
import { panelMailConfigured } from "@/lib/admin-mail";
import { dbConfigured } from "@/lib/db";

export const metadata: Metadata = { title: "Konti og adgang" };
export const dynamic = "force-dynamic";

const SECTION = `${CARD} p-5 sm:p-6`;
const H2 = "text-base font-semibold text-paper";
const LEAD = "mt-1 max-w-2xl text-sm leading-6 text-paper/75";
const LABEL = "mb-1.5 block text-sm font-medium text-paper/80";
const QUIET =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-white/15 px-4 text-sm font-medium text-paper/85 transition-colors hover:bg-white/5 hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-300";

const readNote = (value: string | undefined) => {
  if (!value) return null;
  let text = "";
  try {
    text = decodeURIComponent(value);
  } catch {
    return null;
  }
  if (text.startsWith("ok:")) return { ok: true, text: text.slice(3).slice(0, 240) };
  if (text.startsWith("fejl:")) return { ok: false, text: text.slice(5).slice(0, 240) };
  return null;
};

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
  const note = readNote(jar.get(ACCOUNT_NOTE_COOKIE)?.value);
  const link = owner ? readLink(jar.get(INVITE_LINK_COOKIE)?.value) : null;
  const [own, accounts, log] = await Promise.all([
    ownAccount(actor),
    owner && !actor.shared ? listAccounts(actor) : Promise.resolve([]),
    owner && !actor.shared ? readLog(actor, 80) : Promise.resolve([]),
  ]);
  const setup = own && !own.totpOn && actor.id ? await startCodeSetup(actor.id) : null;
  const mail = panelMailConfigured();

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="System"
        title="Konti og adgang"
        description={`Hver person har sin egen konto med adgangskode og en kode fra telefonen. Panelet logger ud efter ${IDLE_MINUTES} minutter uden brug og efter ${SESSION_HOURS} timer i alt.`}
        actions={
          <Link href="/admin/system" className={QUIET}>
            Til System
          </Link>
        }
      />

      {note && (
        <p
          role={note.ok ? "status" : "alert"}
          data-account-note
          className={`rounded-lg border px-4 py-3 text-sm leading-6 ${note.ok ? "border-emerald-400/25 bg-emerald-400/[0.07] text-emerald-100" : "border-amber-400/30 bg-amber-400/[0.07] text-amber-100"}`}
        >
          {note.text}
        </p>
      )}

      {link && (
        <section aria-labelledby="link-title" className={`${SECTION} border-brand-400/40`}>
          <h2 id="link-title" className={H2}>
            Invitationslink til {link.name || "den nye konto"}
          </h2>
          <p className={LEAD}>
            Giv linket til personen selv, for eksempel i en sikker besked. Det virker én gang og i
            syv dage, og det vises kun her i to minutter.
          </p>
          <p
            data-invite-link
            className="mt-3 break-all rounded-md bg-white/[0.06] px-3 py-2 font-mono text-[13px] text-paper"
          >
            {link.url}
          </p>
        </section>
      )}

      {!dbConfigured && (
        <p className={`${SECTION} text-sm leading-6 text-paper/80`}>
          Panelet har ingen database, så der kan ikke oprettes konti. Den fælles adgangskode er den
          eneste vej ind.
        </p>
      )}

      {actor.shared && dbConfigured && (
        <section aria-labelledby="first-title" className={SECTION} data-first-owner>
          <h2 id="first-title" className={H2}>
            Opret din egen ejerkonto
          </h2>
          <p className={LEAD}>
            Du er logget ind med den fælles adgangskode. Når den første ejer har valgt sin
            adgangskode, virker den fælles ikke længere, og hver handling i panelet bærer et navn.
          </p>
          <form method="post" action="/api/admin/konti" className="mt-4 grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="op" value="create" />
            <div>
              <label htmlFor="first-name" className={LABEL}>
                Dit navn
              </label>
              <input id="first-name" name="name" required maxLength={120} className={`${INPUT} w-full`} />
            </div>
            <div>
              <label htmlFor="first-email" className={LABEL}>
                Din e-mail
              </label>
              <input
                id="first-email"
                name="email"
                type="email"
                required
                maxLength={200}
                autoComplete="email"
                className={`${INPUT} w-full`}
              />
            </div>
            <div className="sm:col-span-2">
              <button type="submit" className={PRIMARY_BUTTON}>
                Opret ejerkontoen
              </button>
              <p className="mt-2 text-[13px] leading-5 text-paper/70">
                {mail
                  ? "Du får et link på e-mail. Åbn det, vælg din adgangskode, og sæt koden op på telefonen."
                  : "Linket vises her bagefter. Åbn det, vælg din adgangskode, og sæt koden op på telefonen."}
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
                Min konto
              </h2>
              <p className={LEAD}>
                {actor.name}, {actor.email}. Rolle: {ROLE_LABEL[actor.role].toLowerCase()}.{" "}
                {own.sessions === 1
                  ? "Du er logget ind på én enhed."
                  : `Du er logget ind på ${own.sessions} enheder.`}
              </p>
            </div>
            {own.sessions > 1 && (
              <form method="post" action="/api/admin/konto">
                <input type="hidden" name="op" value="elsewhere" />
                <button type="submit" className={QUIET}>
                  Log ud på de andre enheder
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
              <QrCode text={setup.uri} label="QR-kode til godkendelsesappen" size={168} />
              <div className="min-w-0">
                <p className="text-sm leading-6 text-paper/80">
                  Scan koden i godkendelsesappen, eller skriv nøglen{" "}
                  <code className="break-all rounded bg-white/10 px-1.5 py-0.5 font-mono text-[13px]">
                    {grouped(setup.secret)}
                  </code>
                  . Skriv så de seks cifre.
                </p>
                <label htmlFor="own-code" className={`${LABEL} mt-3`}>
                  Kode fra appen
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    id="own-code"
                    name="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9 ]{6,7}"
                    maxLength={7}
                    required
                    className={`${INPUT} w-40 text-center font-mono tracking-[0.25em]`}
                  />
                  <button type="submit" className={PRIMARY_BUTTON}>
                    Slå koden til
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <div className="mt-5 grid gap-6 border-t border-white/10 pt-5 lg:grid-cols-2">
              <form method="post" action="/api/admin/konto" className="space-y-3">
                <input type="hidden" name="op" value="password" />
                <h3 className="text-sm font-semibold">Skift adgangskode</h3>
                <PasswordField
                  id="own-current"
                  name="current"
                  label="Nuværende adgangskode"
                  autoComplete="current-password"
                />
                <PasswordField
                  id="own-next"
                  name="next"
                  label="Ny adgangskode"
                  autoComplete="new-password"
                  minLength={PASSWORD_MIN}
                  hint={`Mindst ${PASSWORD_MIN} tegn.`}
                />
                <PasswordField
                  id="own-next2"
                  name="next2"
                  label="Gentag den nye"
                  autoComplete="new-password"
                  minLength={PASSWORD_MIN}
                />
                <button type="submit" className={BUTTON}>
                  Gem den nye adgangskode
                </button>
              </form>
              <form method="post" action="/api/admin/konto" className="space-y-3">
                <input type="hidden" name="op" value="newcode" />
                <h3 className="text-sm font-semibold">Ny telefon</h3>
                <p className="text-sm leading-6 text-paper/75">
                  Har du fået en ny telefon, så sæt koden op igen. Den gamle kode holder op med at
                  virke med det samme.
                </p>
                <label className="flex min-h-11 items-start gap-3 text-sm leading-6">
                  <input type="checkbox" name="confirm" required className="check mt-0.5" />
                  Jeg har den nye telefon ved hånden.
                </label>
                <button type="submit" className={QUIET}>
                  Sæt en ny kode op
                </button>
              </form>
            </div>
          )}
        </section>
      )}

      {owner && !actor.shared && dbConfigured && (
        <section id="konti" aria-labelledby="accounts-title" className={SECTION}>
          <h2 id="accounts-title" className={H2}>
            Konti
          </h2>
          <p className={LEAD}>
            En ændret rolle eller en slukket konto logger personen ud med det samme.
          </p>
          <ul className="mt-4 divide-y divide-white/10 border-y border-white/10" data-accounts>
            {accounts.map((account) => (
              <li key={account.id} className="py-4" data-account={account.email}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h3 className="min-w-0 text-sm font-semibold [overflow-wrap:anywhere]">
                    {account.name}
                    {account.id === actor.id && (
                      <span className="font-normal text-paper/70"> (dig)</span>
                    )}
                  </h3>
                  <p className="text-[13px] text-paper/70">
                    {!account.active
                      ? "Slukket"
                      : !account.hasPassword
                        ? "Inviteret, ikke logget ind endnu"
                        : !account.totpOn
                          ? "Mangler kode på telefonen"
                          : account.lastLoginAt
                            ? `Sidst logget ind ${longWhen(account.lastLoginAt)}`
                            : "Aldrig logget ind"}
                  </p>
                </div>
                <p className="mt-0.5 text-[13px] text-paper/75 [overflow-wrap:anywhere]">
                  {account.email}, {ROLE_LABEL[account.role].toLowerCase()}
                </p>
                {account.id !== actor.id && (
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    <form method="post" action="/api/admin/konti" className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="op" value="update" />
                      <input type="hidden" name="id" value={account.id} />
                      <div>
                        <label htmlFor={`role-${account.id}`} className="sr-only">
                          Rolle for {account.name}
                        </label>
                        <select
                          id={`role-${account.id}`}
                          name="role"
                          defaultValue={account.role}
                          className={INPUT}
                        >
                          {ADMIN_ROLES.map((role) => (
                            <option key={role} value={role}>
                              {ROLE_LABEL[role]}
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
                        Aktiv
                      </label>
                      <input type="hidden" name="active-present" value="1" />
                      <button type="submit" className={BUTTON}>
                        Gem
                      </button>
                    </form>
                    {account.active && account.totpOn && (
                      <form method="post" action="/api/admin/konti">
                        <input type="hidden" name="op" value="resetcode" />
                        <input type="hidden" name="id" value={account.id} />
                        <button type="submit" className={QUIET}>
                          Nulstil kode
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
                          Send invitationen igen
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
            <h3 className="text-sm font-semibold sm:col-span-2">Ny konto</h3>
            <div>
              <label htmlFor="new-name" className={LABEL}>
                Navn
              </label>
              <input id="new-name" name="name" required maxLength={120} className={`${INPUT} w-full`} />
            </div>
            <div>
              <label htmlFor="new-email" className={LABEL}>
                E-mail
              </label>
              <input
                id="new-email"
                name="email"
                type="email"
                required
                maxLength={200}
                className={`${INPUT} w-full`}
              />
            </div>
            <fieldset className="sm:col-span-2">
              <legend className={LABEL}>Rolle</legend>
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
                      <span className="block font-medium">{ROLE_LABEL[role]}</span>
                      <span className="block text-[13px] leading-5 text-paper/75">
                        {ROLE_NOTE[role]}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="sm:col-span-2">
              <button type="submit" className={PRIMARY_BUTTON}>
                Opret og send invitation
              </button>
              {!mail && (
                <p className="mt-2 text-[13px] leading-5 text-paper/70">
                  Mail er ikke sat op, så invitationslinket vises her i to minutter.
                </p>
              )}
            </div>
          </form>
        </section>
      )}

      {owner && !actor.shared && dbConfigured && (
        <section aria-labelledby="log-title" className={SECTION} data-admin-log>
          <h2 id="log-title" className={H2}>
            Hvem gjorde hvad
          </h2>
          <p className={LEAD}>
            Log ind, konti og backup. Ændringer på beskeder og medarbejdere står ved den besked eller
            medarbejder, de hører til, med navnet på den, der lavede dem.
          </p>
          {log.length === 0 ? (
            <p className="mt-4 text-sm text-paper/75">Intet logget endnu.</p>
          ) : (
            <ol className="mt-4 divide-y divide-white/[0.07]">
              {log.map((line) => (
                <li
                  key={line.id}
                  className="grid gap-x-4 gap-y-0.5 py-2.5 text-sm sm:grid-cols-[11rem_minmax(0,1fr)]"
                >
                  <time dateTime={line.at} className="tabular-nums text-paper/70">
                    {longWhen(line.at)}
                  </time>
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    <span className="font-medium">{line.actorName}</span>{" "}
                    <span className="text-paper/80">
                      {(ACCOUNT_ACTION_LABEL[line.action] ?? line.action).toLowerCase()}
                    </span>
                    {line.detail && <span className="text-paper/70">: {line.detail}</span>}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
    </div>
  );
}
