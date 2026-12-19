import Link from "next/link";

import Logo from "@/components/Logo";
import PanelLanguageSwitch from "@/components/admin/PanelLanguageSwitch";
import PasswordField from "@/components/admin/PasswordField";
import QrCode from "@/components/admin/QrCode";
import { AlertIcon, ArrowLeftIcon, CheckIcon } from "@/components/admin/icons";
import styles from "@/components/admin/admin-shell.module.css";
import { IDLE_MINUTES, PASSWORD_MIN } from "@/lib/admin-accounts";
import { makeT, type PanelLang, type T } from "@/lib/panel-i18n";
import { ACCOUNTS, accountSentence, passwordWords } from "@/lib/panel-i18n/accounts";
import { rich } from "@/lib/panel-i18n/rich";

export type WallState =
  | { kind: "unconfigured" }
  | { kind: "signin"; accounts: boolean; shared: boolean; mail: boolean }
  | { kind: "code" }
  | { kind: "setup"; secret: string; uri: string }
  | { kind: "password"; name: string; email: string; reset: boolean };

const FIELD =
  "min-h-12 w-full rounded-lg border border-[#64748b] bg-[#0e1726] px-4 py-3 text-base text-paper transition-colors focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-400/40";
const SUBMIT =
  "mt-5 min-h-12 w-full rounded-lg bg-brand-600 px-5 py-3 text-sm font-semibold text-paper transition-colors hover:bg-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-2 focus-visible:ring-offset-brand-950";
const LABEL = "mb-1.5 block text-sm font-medium text-paper/80";

/** The message a step left behind, in words. Good news is a status, bad news an alert. */
function notice(t: T, failed: string): { tone: "bad" | "good"; text: string } | null {
  if (!failed) return null;
  if (failed === "wrong") return { tone: "bad", text: t("Forkert adgangskode. Prøv igen.") };
  if (failed.startsWith("wrong:")) {
    const left = Number(failed.slice(6));
    return {
      tone: "bad",
      text:
        left > 0
          ? t.n(
              "Forkert e-mail eller adgangskode. Ét forsøg tilbage, før kontoen lukkes i 15 minutter.",
              "Forkert e-mail eller adgangskode. {n} forsøg tilbage, før kontoen lukkes i 15 minutter.",
              left,
            )
          : t("Forkert e-mail eller adgangskode."),
    };
  }
  if (failed === "locked")
    return { tone: "bad", text: t("For mange forkerte forsøg. Prøv igen om 15 minutter.") };
  if (failed === "code")
    return { tone: "bad", text: t("Koden passer ikke. Skriv de seks cifre, appen viser lige nu.") };
  if (failed === "expired")
    return { tone: "bad", text: t("Login-trinnet er udløbet. Start forfra med din adgangskode.") };
  if (failed === "link")
    return { tone: "bad", text: t("Linket er brugt eller udløbet. Bed om et nyt.") };
  if (failed === "mismatch") return { tone: "bad", text: t("De to adgangskoder er ikke ens.") };
  if (failed.startsWith("msg:")) {
    let text = "";
    try {
      text = decodeURIComponent(failed.slice(4)).slice(0, 200);
    } catch {
      text = "";
    }
    return text ? { tone: "bad", text: accountSentence(t, text) } : null;
  }
  if (failed === "password-set") return { tone: "good", text: t("Adgangskoden er gemt.") };
  if (failed === "reset-sent")
    return {
      tone: "good",
      text: t("Hvis adressen hører til en konto, er der sendt et link. Det virker i 30 minutter."),
    };
  return null;
}

/** The base32 key in groups of four, easier to type than one long word. */
const grouped = (secret: string) => secret.match(/.{1,4}/g)?.join(" ") ?? secret;

/**
 * Everything an unauthenticated request gets: the sign-in and its steps.
 *
 * The whole tree is replaced rather than the page redirecting, so no child
 * component runs and nothing it would have read is fetched.
 */
/**
 * The sign-in speaks the panel's language (19 December 2026, the owner: in
 * Persian, making a new account ran into Danish screens): the choice the
 * staff section's switch keeps in its cookie, offered here too. The layout
 * reads the cookie and gives the language; Persian turns the whole screen
 * right to left in the Persian face.
 */
export default function LoginWall({
  state,
  failed,
  lang = "da",
  fontClass = "",
}: {
  state: WallState;
  failed: string;
  lang?: PanelLang;
  /** Vazirmatn's variable, for Persian. */
  fontClass?: string;
}) {
  const t = makeT(lang, ACCOUNTS);
  const words = passwordWords(t);
  const message = notice(t, failed);
  const title =
    state.kind === "code"
      ? t("Skriv koden fra din telefon")
      : state.kind === "setup"
        ? t("Sæt koden op på din telefon")
        : state.kind === "password"
          ? state.reset
            ? t("Vælg en ny adgangskode")
            : t("Velkommen, {name}", { name: state.name.split(/\s+/)[0] })
          : state.kind === "unconfigured"
            ? t("Panelet er ikke sat op")
            : t("Log ind");
  const step = (n: number) => `${t.d(n)}. `;

  return (
    <main
      lang={lang}
      dir={t.dir}
      data-login-lang={lang}
      className={`${styles.login} ${lang === "fa" ? `${fontClass} font-sans [&_*]:!tracking-normal` : ""}`}
    >
      <div className={styles.loginInner}>
        <div className={styles.loginBrand}>
          <Logo className="h-9 w-auto" idPrefix="admin-login" />
          <span>
            <span className={styles.brandName}>Kestro</span>
            <span className={styles.brandLabel}>{t("Administration")}</span>
          </span>
        </div>

        <div className={styles.loginStory}>
          <p className={styles.loginTitle}>
            {t("Beskeder, kunder")}
            <br />
            {t("og medarbejdere.")}
          </p>
          <p className={styles.loginDescription}>
            {t(
              "Hver person logger ind med sin egen konto og en kode fra telefonen. Panelet logger dig ud efter {idle} minutter uden brug.",
              { idle: IDLE_MINUTES },
            )}
          </p>
          <div className={styles.loginArtwork}>
            {/* The public site's original artwork anchors the private workspace
                in Kestro's existing visual identity. It is not a UI preview. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/cards/cat-laptops.webp"
              alt={t("Bærbar computer på et skrivebord med udsigt over byen.")}
              width={1600}
              height={900}
            />
          </div>
          <p className={styles.loginCaption}>
            {t("Refurbished business IT fra {brand}", { brand: "Kestro" })}
          </p>
        </div>

        <section className={styles.loginCard} aria-labelledby="admin-login-title">
          <div className="mb-5 flex justify-end">
            <PanelLanguageSwitch current={lang} label={t("Sprog")} />
          </div>
          <h1
            id="admin-login-title"
            className="flex items-center gap-2 font-display text-2xl font-bold tracking-tight"
          >
            {state.kind === "unconfigured" && (
              <AlertIcon className="h-5 w-5 flex-none text-amber-300" />
            )}
            {title}
          </h1>

          {message &&
            (message.tone === "bad" ? (
              <p
                role="alert"
                data-login-notice
                className="mt-5 flex items-start gap-2.5 rounded-e-lg border-s-2 border-red-400/80 bg-red-400/[0.08] px-4 py-3 text-sm leading-6 text-red-100/90"
              >
                <AlertIcon className="mt-0.5 h-4 w-4 flex-none text-red-300" />
                {message.text}
              </p>
            ) : (
              <p
                role="status"
                data-login-notice
                className="mt-5 flex items-start gap-2.5 rounded-e-lg border-s-2 border-emerald-400/80 bg-emerald-400/[0.08] px-4 py-3 text-sm leading-6 text-emerald-100"
              >
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-emerald-300" />
                {message.text}
              </p>
            ))}

          {state.kind === "unconfigured" && (
            <p className="mt-3 text-sm leading-6 text-paper/75">
              {rich(
                t(
                  "Der er ingen adgangskode konfigureret, så panelet er lukket. Sæt {name} i {host}, og deploy igen.",
                ),
                {
                  name: (
                    <code dir="ltr" className="bg-white/10 px-1.5 py-0.5 text-brand-200">
                      ADMIN_PASSWORD
                    </code>
                  ),
                  host: <bdi>Vercel</bdi>,
                },
              )}
            </p>
          )}

          {state.kind === "signin" && (
            <>
              {state.accounts ? (
                <form action="/api/admin/login" method="post" className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="login-email" className={LABEL}>
                      {t("E-mail")}
                    </label>
                    <input
                      id="login-email"
                      name="email"
                      type="email"
                      required
                      autoComplete="username"
                      autoFocus
                      spellCheck={false}
                      autoCapitalize="off"
                      dir="ltr"
                      className={`${FIELD} text-start`}
                    />
                  </div>
                  <PasswordField
                    id="login-password"
                    name="password"
                    label={t("Adgangskode")}
                    autoComplete="current-password"
                    words={words}
                  />
                  <button type="submit" className={SUBMIT}>
                    {t("Fortsæt")}
                  </button>
                </form>
              ) : (
                <form action="/api/admin/login" method="post" className="mt-6">
                  <p className="mb-4 text-sm leading-6 text-paper/75">
                    {t(
                      "Panelet har ingen konti endnu. Log ind med den fælles adgangskode, og opret din egen ejerkonto under Konti.",
                    )}
                  </p>
                  <PasswordField
                    id="password"
                    name="password"
                    label={t("Adgangskode")}
                    autoComplete="current-password"
                    autoFocus
                    words={words}
                  />
                  <button type="submit" className={SUBMIT}>
                    {t("Log ind")}
                  </button>
                </form>
              )}
              {state.accounts && (
                <details className="group mt-5 border-t border-white/10 pt-3">
                  <summary className="inline-flex min-h-11 cursor-pointer list-none items-center text-sm font-medium text-brand-200 hover:text-paper [&::-webkit-details-marker]:hidden">
                    {t("Glemt adgangskoden?")}
                  </summary>
                  {state.mail ? (
                    <form action="/api/admin/login/glemt" method="post" className="mt-2 space-y-3">
                      {/* The mail is written in the language on this screen. */}
                      <input type="hidden" name="lang" value={lang} />
                      <p className="text-sm leading-6 text-paper/75">
                        {t(
                          "Skriv din e-mail, så sender vi et link til en ny adgangskode. Koden fra telefonen skal du stadig bruge bagefter.",
                        )}
                      </p>
                      <label htmlFor="reset-email" className="sr-only">
                        {t("E-mail")}
                      </label>
                      <input
                        id="reset-email"
                        name="email"
                        type="email"
                        required
                        autoComplete="username"
                        placeholder={t("din@adresse.dk")}
                        className={`${FIELD} text-start placeholder:text-paper/65`}
                      />
                      <button
                        type="submit"
                        className="min-h-11 rounded-lg border border-white/20 px-4 text-sm font-semibold text-paper hover:bg-white/5"
                      >
                        {t("Send link")}
                      </button>
                    </form>
                  ) : (
                    <p className="mt-2 text-sm leading-6 text-paper/75">
                      {t("Bed panelets ejer om at sende dig en ny invitation under Konti.")}
                    </p>
                  )}
                </details>
              )}
              {state.accounts && state.shared && (
                <details className="mt-1">
                  <summary className="inline-flex min-h-11 cursor-pointer list-none items-center text-sm font-medium text-brand-200 hover:text-paper [&::-webkit-details-marker]:hidden">
                    {t("Log ind med den fælles adgangskode")}
                  </summary>
                  <form action="/api/admin/login" method="post" className="mt-2">
                    <PasswordField
                      id="password"
                      name="password"
                      label={t("Fælles adgangskode")}
                      autoComplete="current-password"
                      words={words}
                    />
                    <button type="submit" className={SUBMIT}>
                      {t("Log ind")}
                    </button>
                  </form>
                </details>
              )}
            </>
          )}

          {state.kind === "code" && (
            <form action="/api/admin/login/kode" method="post" className="mt-6">
              <label htmlFor="login-code" className={LABEL}>
                {t("Kode fra godkendelsesappen")}
              </label>
              <input
                id="login-code"
                name="code"
                inputMode="numeric"
                pattern="[0-9۰-۹٠-٩ ]{6,7}"
                maxLength={7}
                required
                autoComplete="one-time-code"
                autoFocus
                dir="ltr"
                className={`${FIELD} text-center font-mono text-2xl tracking-[0.3em]`}
              />
              <button type="submit" className={SUBMIT}>
                {t("Log ind")}
              </button>
              <p className="mt-4 text-[13px] leading-5 text-paper/70">
                {t("Har du mistet telefonen, kan panelets ejer nulstille koden under Konti.")}
              </p>
            </form>
          )}

          {state.kind === "setup" && (
            <form action="/api/admin/login/kode" method="post" className="mt-5">
              <ol className="space-y-4 text-sm leading-6 text-paper/80">
                <li>
                  {step(1)}
                  {t("Åbn en godkendelsesapp på telefonen, for eksempel {apps}.", {
                    /* Two names, as the invitation mail gives them; a third with a
                       digit in it ("1Password") read as Persian in Persian. */
                    apps: t.list(["Microsoft Authenticator", "Google Authenticator"]),
                  })}
                </li>
                <li>
                  {step(2)}
                  {t("Scan koden, eller skriv nøglen ind i appen.")}
                  <span className="mt-3 flex flex-wrap items-center gap-4">
                    <QrCode text={state.uri} label={t("QR-kode til godkendelsesappen")} size={168} />
                    <code
                      dir="ltr"
                      data-totp-key
                      className="break-all rounded-md bg-white/10 px-2 py-1 font-mono text-[13px] tracking-wider text-paper"
                    >
                      {grouped(state.secret)}
                    </code>
                  </span>
                </li>
                <li>
                  <label htmlFor="setup-code">
                    {step(3)}
                    {t("Skriv de seks cifre, appen viser.")}
                  </label>
                </li>
              </ol>
              <input
                id="setup-code"
                name="code"
                inputMode="numeric"
                pattern="[0-9۰-۹٠-٩ ]{6,7}"
                maxLength={7}
                required
                autoComplete="one-time-code"
                dir="ltr"
                className={`${FIELD} mt-2 text-center font-mono text-2xl tracking-[0.3em]`}
              />
              <button type="submit" className={SUBMIT}>
                {t("Slå koden til og log ind")}
              </button>
            </form>
          )}

          {state.kind === "password" && (
            <form action="/api/admin/login/link" method="post" className="mt-5 space-y-4">
              <p className="text-sm leading-6 text-paper/75">
                {rich(
                  t(
                    state.reset
                      ? "Kontoen er {email}. Vælg en adgangskode, som kun du kender."
                      : "Din konto er {email}. Vælg en adgangskode, som kun du kender.",
                  ),
                  {
                    email: (
                      <bdi dir="ltr" className="font-medium text-paper">
                        {state.email}
                      </bdi>
                    ),
                  },
                )}
              </p>
              <PasswordField
                id="new-password"
                name="password"
                label={t("Ny adgangskode")}
                autoComplete="new-password"
                minLength={PASSWORD_MIN}
                autoFocus
                hint={t("Mindst {n} tegn. En sætning, du kan huske, er stærkere end et kort ord.", {
                  n: PASSWORD_MIN,
                })}
                words={words}
              />
              <PasswordField
                id="new-password-2"
                name="password2"
                label={t("Gentag adgangskoden")}
                autoComplete="new-password"
                minLength={PASSWORD_MIN}
                words={words}
              />
              <button type="submit" className={SUBMIT}>
                {t("Gem adgangskoden")}
              </button>
            </form>
          )}
        </section>

        <Link href="/" className={styles.loginFoot}>
          <ArrowLeftIcon className="h-4 w-4 rtl:-scale-x-100" />
          {t("Til {site}", { site: "kestro.dk" })}
        </Link>
      </div>
    </main>
  );
}
