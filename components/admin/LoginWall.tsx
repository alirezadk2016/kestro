import Link from "next/link";

import Logo from "@/components/Logo";
import PasswordField from "@/components/admin/PasswordField";
import QrCode from "@/components/admin/QrCode";
import { AlertIcon, ArrowLeftIcon, CheckIcon } from "@/components/admin/icons";
import styles from "@/components/admin/admin-shell.module.css";
import { PASSWORD_MIN } from "@/lib/admin-accounts";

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
function notice(failed: string): { tone: "bad" | "good"; text: string } | null {
  if (!failed) return null;
  if (failed === "wrong") return { tone: "bad", text: "Forkert adgangskode. Prøv igen." };
  if (failed.startsWith("wrong:")) {
    const left = Number(failed.slice(6));
    return {
      tone: "bad",
      text:
        left > 0
          ? `Forkert e-mail eller adgangskode. ${left} ${left === 1 ? "forsøg" : "forsøg"} tilbage, før kontoen lukkes i 15 minutter.`
          : "Forkert e-mail eller adgangskode.",
    };
  }
  if (failed === "locked")
    return { tone: "bad", text: "For mange forkerte forsøg. Prøv igen om 15 minutter." };
  if (failed === "code")
    return { tone: "bad", text: "Koden passer ikke. Skriv de seks cifre, appen viser lige nu." };
  if (failed === "expired")
    return { tone: "bad", text: "Login-trinnet er udløbet. Start forfra med din adgangskode." };
  if (failed === "link")
    return { tone: "bad", text: "Linket er brugt eller udløbet. Bed om et nyt." };
  if (failed === "mismatch") return { tone: "bad", text: "De to adgangskoder er ikke ens." };
  if (failed.startsWith("msg:")) {
    let text = "";
    try {
      text = decodeURIComponent(failed.slice(4)).slice(0, 200);
    } catch {
      text = "";
    }
    return text ? { tone: "bad", text } : null;
  }
  if (failed === "password-set") return { tone: "good", text: "Adgangskoden er gemt." };
  if (failed === "reset-sent")
    return {
      tone: "good",
      text: "Hvis adressen hører til en konto, er der sendt et link. Det virker i 30 minutter.",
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
export default function LoginWall({ state, failed }: { state: WallState; failed: string }) {
  const message = notice(failed);
  const title =
    state.kind === "code"
      ? "Skriv koden fra din telefon"
      : state.kind === "setup"
        ? "Sæt koden op på din telefon"
        : state.kind === "password"
          ? state.reset
            ? "Vælg en ny adgangskode"
            : `Velkommen, ${state.name.split(/\s+/)[0]}`
          : state.kind === "unconfigured"
            ? "Panelet er ikke sat op"
            : "Log ind";

  return (
    <main className={styles.login}>
      <div className={styles.loginInner}>
        <div className={styles.loginBrand}>
          <Logo className="h-9 w-auto" idPrefix="admin-login" />
          <span>
            <span className={styles.brandName}>Kestro</span>
            <span className={styles.brandLabel}>Administration</span>
          </span>
        </div>

        <div className={styles.loginStory}>
          <p className={styles.loginTitle}>
            Beskeder, kunder
            <br />
            og medarbejdere.
          </p>
          <p className={styles.loginDescription}>
            Hver person logger ind med sin egen konto og en kode fra telefonen. Panelet logger dig
            ud efter 30 minutter uden brug.
          </p>
          <div className={styles.loginArtwork}>
            {/* The public site's original artwork anchors the private workspace
                in Kestro's existing visual identity. It is not a UI preview. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/cards/cat-laptops.webp"
              alt="Bærbar computer på et skrivebord med udsigt over byen."
              width={1600}
              height={900}
            />
          </div>
          <p className={styles.loginCaption}>Refurbished business IT fra Kestro</p>
        </div>

        <section className={styles.loginCard} aria-labelledby="admin-login-title">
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
                className="mt-5 flex items-start gap-2.5 rounded-r-lg border-l-2 border-red-400/80 bg-red-400/[0.08] px-4 py-3 text-sm leading-6 text-red-100/90"
              >
                <AlertIcon className="mt-0.5 h-4 w-4 flex-none text-red-300" />
                {message.text}
              </p>
            ) : (
              <p
                role="status"
                data-login-notice
                className="mt-5 flex items-start gap-2.5 rounded-r-lg border-l-2 border-emerald-400/80 bg-emerald-400/[0.08] px-4 py-3 text-sm leading-6 text-emerald-100"
              >
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-emerald-300" />
                {message.text}
              </p>
            ))}

          {state.kind === "unconfigured" && (
            <p className="mt-3 text-sm leading-6 text-paper/75">
              Der er ingen adgangskode konfigureret, så panelet er lukket. Sæt{" "}
              <code className="bg-white/10 px-1.5 py-0.5 text-brand-200">ADMIN_PASSWORD</code> i
              Vercel, og deploy igen.
            </p>
          )}

          {state.kind === "signin" && (
            <>
              {state.accounts ? (
                <form action="/api/admin/login" method="post" className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="login-email" className={LABEL}>
                      E-mail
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
                      className={FIELD}
                    />
                  </div>
                  <PasswordField
                    id="login-password"
                    name="password"
                    label="Adgangskode"
                    autoComplete="current-password"
                  />
                  <button type="submit" className={SUBMIT}>
                    Fortsæt
                  </button>
                </form>
              ) : (
                <form action="/api/admin/login" method="post" className="mt-6">
                  <p className="mb-4 text-sm leading-6 text-paper/75">
                    Panelet har ingen konti endnu. Log ind med den fælles adgangskode, og opret
                    din egen ejerkonto under Konti.
                  </p>
                  <PasswordField
                    id="password"
                    name="password"
                    label="Adgangskode"
                    autoComplete="current-password"
                    autoFocus
                  />
                  <button type="submit" className={SUBMIT}>
                    Log ind
                  </button>
                </form>
              )}
              {state.accounts && (
                <details className="group mt-5 border-t border-white/10 pt-3">
                  <summary className="inline-flex min-h-11 cursor-pointer list-none items-center text-sm font-medium text-brand-200 hover:text-paper [&::-webkit-details-marker]:hidden">
                    Glemt adgangskoden?
                  </summary>
                  {state.mail ? (
                    <form action="/api/admin/login/glemt" method="post" className="mt-2 space-y-3">
                      <p className="text-sm leading-6 text-paper/75">
                        Skriv din e-mail, så sender vi et link til en ny adgangskode. Koden fra
                        telefonen skal du stadig bruge bagefter.
                      </p>
                      <label htmlFor="reset-email" className="sr-only">
                        E-mail
                      </label>
                      <input
                        id="reset-email"
                        name="email"
                        type="email"
                        required
                        autoComplete="username"
                        placeholder="din@adresse.dk"
                        className={`${FIELD} placeholder:text-paper/65`}
                      />
                      <button
                        type="submit"
                        className="min-h-11 rounded-lg border border-white/20 px-4 text-sm font-semibold text-paper hover:bg-white/5"
                      >
                        Send link
                      </button>
                    </form>
                  ) : (
                    <p className="mt-2 text-sm leading-6 text-paper/75">
                      Bed panelets ejer om at sende dig en ny invitation under Konti.
                    </p>
                  )}
                </details>
              )}
              {state.accounts && state.shared && (
                <details className="mt-1">
                  <summary className="inline-flex min-h-11 cursor-pointer list-none items-center text-sm font-medium text-brand-200 hover:text-paper [&::-webkit-details-marker]:hidden">
                    Log ind med den fælles adgangskode
                  </summary>
                  <form action="/api/admin/login" method="post" className="mt-2">
                    <PasswordField
                      id="password"
                      name="password"
                      label="Fælles adgangskode"
                      autoComplete="current-password"
                    />
                    <button type="submit" className={SUBMIT}>
                      Log ind
                    </button>
                  </form>
                </details>
              )}
            </>
          )}

          {state.kind === "code" && (
            <form action="/api/admin/login/kode" method="post" className="mt-6">
              <label htmlFor="login-code" className={LABEL}>
                Kode fra godkendelsesappen
              </label>
              <input
                id="login-code"
                name="code"
                inputMode="numeric"
                pattern="[0-9 ]{6,7}"
                maxLength={7}
                required
                autoComplete="one-time-code"
                autoFocus
                className={`${FIELD} text-center font-mono text-2xl tracking-[0.3em]`}
              />
              <button type="submit" className={SUBMIT}>
                Log ind
              </button>
              <p className="mt-4 text-[13px] leading-5 text-paper/70">
                Har du mistet telefonen, kan panelets ejer nulstille koden under Konti.
              </p>
            </form>
          )}

          {state.kind === "setup" && (
            <form action="/api/admin/login/kode" method="post" className="mt-5">
              <ol className="space-y-4 text-sm leading-6 text-paper/80">
                <li>
                  1. Åbn en godkendelsesapp på telefonen, for eksempel Microsoft Authenticator,
                  Google Authenticator eller 1Password.
                </li>
                <li>
                  2. Scan koden, eller skriv nøglen ind i appen.
                  <span className="mt-3 flex flex-wrap items-center gap-4">
                    <QrCode text={state.uri} label="QR-kode til godkendelsesappen" size={168} />
                    <code
                      data-totp-key
                      className="break-all rounded-md bg-white/10 px-2 py-1 font-mono text-[13px] tracking-wider text-paper"
                    >
                      {grouped(state.secret)}
                    </code>
                  </span>
                </li>
                <li>
                  <label htmlFor="setup-code">3. Skriv de seks cifre, appen viser.</label>
                </li>
              </ol>
              <input
                id="setup-code"
                name="code"
                inputMode="numeric"
                pattern="[0-9 ]{6,7}"
                maxLength={7}
                required
                autoComplete="one-time-code"
                className={`${FIELD} mt-2 text-center font-mono text-2xl tracking-[0.3em]`}
              />
              <button type="submit" className={SUBMIT}>
                Slå koden til og log ind
              </button>
            </form>
          )}

          {state.kind === "password" && (
            <form action="/api/admin/login/link" method="post" className="mt-5 space-y-4">
              <p className="text-sm leading-6 text-paper/75">
                {state.reset ? "Kontoen" : "Din konto"} er{" "}
                <span className="font-medium text-paper">{state.email}</span>. Vælg en
                adgangskode, som kun du kender.
              </p>
              <PasswordField
                id="new-password"
                name="password"
                label="Ny adgangskode"
                autoComplete="new-password"
                minLength={PASSWORD_MIN}
                autoFocus
                hint={`Mindst ${PASSWORD_MIN} tegn. En sætning, du kan huske, er stærkere end et kort ord.`}
              />
              <PasswordField
                id="new-password-2"
                name="password2"
                label="Gentag adgangskoden"
                autoComplete="new-password"
                minLength={PASSWORD_MIN}
              />
              <button type="submit" className={SUBMIT}>
                Gem adgangskoden
              </button>
            </form>
          )}
        </section>

        <Link href="/" className={styles.loginFoot}>
          <ArrowLeftIcon className="h-4 w-4" />
          Til kestro.dk
        </Link>
      </div>
    </main>
  );
}
