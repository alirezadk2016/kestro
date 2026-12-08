"use client";

import { Mail, Phone } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { buttonClass } from "@/components/Button";
import TeamPhotoEditor from "@/components/admin/team/TeamPhotoEditor";
import { CARD, EYEBROW, INPUT, PRIMARY_BUTTON, BUTTON } from "@/components/admin/tokens";
import { TEAM_LIMITS } from "@/lib/team-input";

/*
 * A person's words and settings, with the card as /om-os will show it beside
 * them (7 December 2026).
 *
 * The form is a plain form that posts to /api/admin/team/save and works
 * without JavaScript; the browser holds every field to the server's limits
 * (lib/team-input.ts) before it is sent. What JavaScript adds is the live
 * card, the counters, and a warning before leaving with changes unsaved.
 */

export type EditableMember = {
  id: string;
  name: string;
  role_da: string;
  role_en: string;
  bio_da: string;
  bio_en: string;
  email: string | null;
  phone: string | null;
  visible: boolean;
  handles_enquiries: boolean;
  primary_for: "da" | "en" | null;
  author: boolean;
};

type Fields = {
  name: string;
  role_da: string;
  role_en: string;
  bio_da: string;
  bio_en: string;
  email: string;
  phone: string;
  visible: boolean;
  handles: boolean;
  primary_for: "" | "da" | "en";
};

const EMPTY: Fields = {
  name: "",
  role_da: "",
  role_en: "",
  bio_da: "",
  bio_en: "",
  email: "",
  phone: "",
  visible: true,
  handles: false,
  primary_for: "",
};

/* The browser's pattern attribute is compiled with the v flag, where a
   bracket, a parenthesis and a hyphen inside a class must be escaped. */
const PHONE_PATTERN = "\\+?[0-9][0-9 \\(\\)\\-]{4,22}[0-9]";
const PLAIN_PATTERN = "[^<>]*";

const LABEL = "block text-sm font-medium text-paper/85";
const HINT = "mt-1.5 text-xs leading-5 text-paper/70";
const SECTION = `${CARD} p-5 sm:p-6`;
const SECTION_TITLE = "font-display text-lg font-bold tracking-tight text-paper";

function monogram(name: string) {
  const parts = name.split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return (
    parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0].slice(0, 2)
  ).toUpperCase();
}

function Counter({ value, max, advised }: { value: string; max: number; advised?: number }) {
  const long = advised !== undefined && value.length > advised;
  return (
    <span
      aria-live="polite"
      className={`tabular-nums text-xs ${long ? "text-amber-200" : "text-paper/70"}`}
    >
      {value.length} / {max}
      {long && " · kortere læses bedre på kortet"}
    </span>
  );
}

export default function TeamMemberEditor({
  member,
  photo: storedPhoto,
  primaries,
  after,
}: {
  member: EditableMember | null;
  /** Below the form in the same column: the way off the site. */
  after?: ReactNode;
  photo: string | null;
  /** Who holds each market's first contact now, if somebody else does. */
  primaries: { da: string | null; en: string | null };
}) {
  /* The photograph as the server last answered, for the editor and the card
     beside the form alike; a new render of the page brings its own. */
  const [photo, setPhoto] = useState(storedPhoto);
  useEffect(() => setPhoto(storedPhoto), [storedPhoto]);
  const initial: Fields = member
    ? {
        name: member.name,
        role_da: member.role_da,
        role_en: member.role_en,
        bio_da: member.bio_da,
        bio_en: member.bio_en,
        email: member.email ?? "",
        phone: member.phone ?? "",
        visible: member.visible,
        handles: member.handles_enquiries,
        primary_for: member.primary_for ?? "",
      }
    : EMPTY;
  const [fields, setFields] = useState<Fields>(initial);
  const [lang, setLang] = useState<"da" | "en">("da");
  const [sending, setSending] = useState(false);
  const saved = useRef(JSON.stringify(initial));
  const dirty = JSON.stringify(fields) !== saved.current;

  const set = <K extends keyof Fields>(key: K, value: Fields[K]) =>
    setFields((current) => ({ ...current, [key]: value }));

  /* Leaving with changes unsaved asks first; sending the form does not. */
  useEffect(() => {
    if (!dirty || sending) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, sending]);

  /* Back to this page from the browser's history: the form was sent, the
     page restored as it was, and the button must not stay disabled. */
  useEffect(() => {
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) setSending(false);
    };
    window.addEventListener("pageshow", restored);
    /* Any form on the page that is really sent — the delete below the form
       included — leaves on purpose: no "changes not saved" question. */
    const leaving = (event: SubmitEvent) => {
      if (!event.defaultPrevented) setSending(true);
    };
    document.addEventListener("submit", leaving);
    return () => {
      window.removeEventListener("pageshow", restored);
      document.removeEventListener("submit", leaving);
    };
  }, []);

  /* A textarea has no pattern attribute, so the angle brackets are refused
     here, in the browser's own validation message. */
  const plainText = (event: React.ChangeEvent<HTMLTextAreaElement>) =>
    event.target.setCustomValidity(/[<>]/.test(event.target.value) ? "Fjern < og >." : "");

  const role = lang === "da" ? fields.role_da : fields.role_en;
  const bio = lang === "da" ? fields.bio_da : fields.bio_en;
  const marketNote = (market: "da" | "en") =>
    primaries[market] ? ` (nu ${primaries[market]})` : " (ingen nu)";

  const preview = (
    <aside aria-labelledby="team-preview-title" className="lg:sticky lg:top-6">
      <div className={SECTION}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="team-preview-title" className={SECTION_TITLE}>
            Forhåndsvisning
          </h2>
          <div role="group" aria-label="Sprog i forhåndsvisningen" className="flex gap-1">
            {(["da", "en"] as const).map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={lang === code}
                onClick={() => setLang(code)}
                className={`min-h-11 min-w-11 rounded-md px-3 text-sm font-semibold transition-colors ${
                  lang === code
                    ? "bg-brand-600 text-paper"
                    : "text-paper/75 hover:bg-white/[0.06] hover:text-paper"
                }`}
              >
                {code === "da" ? "Dansk" : "English"}
              </button>
            ))}
          </div>
        </div>
        <p className={`${EYEBROW} mt-1`}>
          Kortet, som det står på {lang === "da" ? "Om os" : "About us"}.
        </p>
        <div className="mt-4 rounded-lg bg-ink-900 p-3 sm:p-4">
          <div className={`plate flex flex-col p-6 ${fields.visible ? "" : "opacity-80"}`}>
            <div className="flex items-center gap-4">
              <div className="h-[72px] w-[72px] flex-none overflow-hidden rounded-xl ring-1 ring-white/10">
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photo}
                    alt=""
                    width={72}
                    height={72}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="flex h-full w-full items-center justify-center bg-brand-50 font-display text-[26px] font-extrabold tracking-display text-brand-700 ring-1 ring-inset ring-brand-200"
                  >
                    {monogram(fields.name)}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <h3 className="break-words font-display t-h3 font-bold tracking-tight text-paper">
                  {fields.name || "Navn"}
                </h3>
                <p className="mt-0.5 text-sm font-semibold leading-[1.5] text-brand-300">
                  {role || (lang === "da" ? "Rolle" : "Role")}
                </p>
              </div>
            </div>
            <p className="mt-5 break-words text-sm leading-[1.65] text-paper/75">
              {bio || (lang === "da" ? "Præsentationen står her." : "The presentation goes here.")}
            </p>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              {fields.phone && (
                <span className={buttonClass("primary")} aria-hidden="true">
                  <Phone className="h-4 w-4 flex-shrink-0" strokeWidth={2} />
                  {fields.phone}
                </span>
              )}
              <span
                aria-hidden="true"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] px-5 text-sm font-semibold text-paper"
              >
                <Mail className="h-4 w-4 flex-shrink-0 text-brand-300" strokeWidth={2} />
                {lang === "da" ? "Skriv til os" : "Write to us"}
              </span>
            </div>
          </div>
        </div>
        <ul className="mt-4 space-y-1.5 text-sm leading-6 text-paper/75">
          {!fields.visible && <li>Skjult: kortet står ikke på siden.</li>}
          {fields.handles && <li>Står også ved kontaktformularen på forsiden.</li>}
          {fields.primary_for && (member?.author || fields.visible) && (
            <li>
              Første kontakt på det {fields.primary_for === "da" ? "danske" : "engelske"} site: står
              først på Om os og i kontaktkortet.
            </li>
          )}
        </ul>
      </div>
    </aside>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:items-start">
      <div className="min-w-0 space-y-6">
        {member ? (
          <section aria-labelledby="team-photo-title" className={SECTION}>
            <h2 id="team-photo-title" className={SECTION_TITLE}>
              Billede
            </h2>
            <div className="mt-4">
              <TeamPhotoEditor id={member.id} name={member.name} photo={photo} onPhoto={setPhoto} />
            </div>
          </section>
        ) : (
          <p className="rounded-lg bg-[var(--admin-inset)] px-4 py-3 text-sm leading-6 text-paper/75">
            Billedet tilføjes, når personen er oprettet: siden med billedet åbner, så snart du
            gemmer.
          </p>
        )}

        <form
          id="team-form"
          action="/api/admin/team/save"
          method="post"
          onSubmit={() => setSending(true)}
          className="space-y-6"
        >
          <input type="hidden" name="id" value={member?.id ?? ""} />

          <section aria-labelledby="team-name-title" className={SECTION}>
            <h2 id="team-name-title" className={SECTION_TITLE}>
              Navn og rolle
            </h2>
            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="team-name" className={LABEL}>
                  Navn
                </label>
                <input
                  id="team-name"
                  name="name"
                  required
                  minLength={TEAM_LIMITS.name.min}
                  maxLength={TEAM_LIMITS.name.max}
                  pattern={PLAIN_PATTERN}
                  autoComplete="off"
                  aria-describedby="team-name-hint"
                  value={fields.name}
                  onChange={(event) => set("name", event.target.value)}
                  className={`${INPUT} mt-2 w-full`}
                />
                <p id="team-name-hint" className={HINT}>
                  Som personen vil stå på siden, fx fornavn og efternavn.
                  {member && ` Adressen på kortet er /om-os#${member.id} og ændres ikke.`}
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="team-role-da" className={LABEL}>
                    Rolle på dansk
                  </label>
                  <input
                    id="team-role-da"
                    name="role_da"
                    required
                    minLength={TEAM_LIMITS.role.min}
                    maxLength={TEAM_LIMITS.role.max}
                    pattern={PLAIN_PATTERN}
                    value={fields.role_da}
                    onChange={(event) => set("role_da", event.target.value)}
                    onFocus={() => setLang("da")}
                    className={`${INPUT} mt-2 w-full`}
                  />
                </div>
                <div>
                  <label htmlFor="team-role-en" className={LABEL}>
                    Rolle på engelsk
                  </label>
                  <input
                    id="team-role-en"
                    name="role_en"
                    required
                    lang="en"
                    minLength={TEAM_LIMITS.role.min}
                    maxLength={TEAM_LIMITS.role.max}
                    pattern={PLAIN_PATTERN}
                    value={fields.role_en}
                    onChange={(event) => set("role_en", event.target.value)}
                    onFocus={() => setLang("en")}
                    className={`${INPUT} mt-2 w-full`}
                  />
                </div>
              </div>
            </div>
          </section>

          <section aria-labelledby="team-bio-title" className={SECTION}>
            <h2 id="team-bio-title" className={SECTION_TITLE}>
              Præsentation
            </h2>
            <p id="team-bio-hint" className="mt-1 text-sm leading-6 text-paper/75">
              Hvad personen gør for kunden, i to eller tre sætninger. Kun det, der er sandt i dag.
            </p>
            <div className="mt-4 grid gap-4 xl:grid-cols-2">
              {(["da", "en"] as const).map((code) => {
                const key = code === "da" ? "bio_da" : "bio_en";
                return (
                  <div key={code}>
                    <div className="flex items-baseline justify-between gap-3">
                      <label htmlFor={`team-${key}`} className={LABEL}>
                        {code === "da" ? "På dansk" : "På engelsk"}
                      </label>
                      <Counter
                        value={fields[key]}
                        max={TEAM_LIMITS.bio.max}
                        advised={TEAM_LIMITS.bio.advised}
                      />
                    </div>
                    <textarea
                      id={`team-${key}`}
                      name={key}
                      required
                      lang={code}
                      rows={6}
                      minLength={TEAM_LIMITS.bio.min}
                      maxLength={TEAM_LIMITS.bio.max}
                      aria-describedby="team-bio-hint"
                      value={fields[key]}
                      onChange={(event) => {
                        plainText(event);
                        set(key, event.target.value);
                      }}
                      onFocus={() => setLang(code)}
                      className={`${INPUT} mt-2 block w-full resize-y leading-6`}
                    />
                  </div>
                );
              })}
            </div>
          </section>

          <section aria-labelledby="team-contact-title" className={SECTION}>
            <h2 id="team-contact-title" className={SECTION_TITLE}>
              Kontakt
            </h2>
            <p id="team-contact-hint" className="mt-1 text-sm leading-6 text-paper/75">
              Begge er valgfri og står offentligt på kortet. Uden e-mail skriver kunden til
              kontakt@kestro.dk; uden telefon er der ingen knap til at ringe.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="team-email" className={LABEL}>
                  E-mail
                </label>
                <input
                  id="team-email"
                  name="email"
                  type="email"
                  maxLength={TEAM_LIMITS.email.max}
                  autoComplete="off"
                  aria-describedby="team-contact-hint"
                  value={fields.email}
                  onChange={(event) => set("email", event.target.value)}
                  className={`${INPUT} mt-2 w-full`}
                />
              </div>
              <div>
                <label htmlFor="team-phone" className={LABEL}>
                  Telefon
                </label>
                <input
                  id="team-phone"
                  name="phone"
                  type="tel"
                  maxLength={TEAM_LIMITS.phone.max}
                  pattern={PHONE_PATTERN}
                  autoComplete="off"
                  placeholder="+45 …"
                  aria-describedby="team-contact-hint"
                  value={fields.phone}
                  onChange={(event) => set("phone", event.target.value)}
                  className={`${INPUT} mt-2 w-full`}
                />
              </div>
            </div>
          </section>

          <section aria-labelledby="team-place-title" className={SECTION}>
            <h2 id="team-place-title" className={SECTION_TITLE}>
              På siden
            </h2>
            <div className="mt-4 space-y-5">
              <div>
                {member?.author && <input type="hidden" name="visible" value="on" />}
                <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-paper/85">
                  <input
                    id="team-visible"
                    type="checkbox"
                    name={member?.author ? undefined : "visible"}
                    checked={member?.author ? true : fields.visible}
                    disabled={member?.author}
                    aria-describedby="team-visible-hint"
                    onChange={(event) => set("visible", event.target.checked)}
                    className="h-5 w-5 flex-none accent-brand-500"
                  />
                  Vis på siden
                </label>
                <p id="team-visible-hint" className="pl-8 text-xs leading-5 text-paper/70">
                  {member?.author
                    ? "Står som forfatter på artikler, så kortet bliver på siden."
                    : "Uden flueben er personen gemt her, men står ikke på siden og er ingen markeds første kontakt."}
                </p>
              </div>
              <div>
                <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-paper/85">
                  <input
                    id="team-handles"
                    type="checkbox"
                    name="handles"
                    checked={fields.handles}
                    aria-describedby="team-handles-hint"
                    onChange={(event) => set("handles", event.target.checked)}
                    className="h-5 w-5 flex-none accent-brand-500"
                  />
                  Svarer på henvendelser
                </label>
                <p id="team-handles-hint" className="pl-8 text-xs leading-5 text-paper/70">
                  Står ved kontaktformularen på forsiden som en af dem, kunden taler med.
                </p>
              </div>
              <div>
                <label htmlFor="team-primary" className={LABEL}>
                  Første kontakt
                </label>
                <select
                  id="team-primary"
                  name="primary_for"
                  aria-describedby="team-primary-hint"
                  disabled={!(member?.author || fields.visible)}
                  value={member?.author || fields.visible ? fields.primary_for : ""}
                  onChange={(event) =>
                    set("primary_for", event.target.value as Fields["primary_for"])
                  }
                  className={`${INPUT} mt-2 w-full sm:w-auto`}
                >
                  <option value="">Ingen</option>
                  <option value="da">Det danske site, Norden{marketNote("da")}</option>
                  <option value="en">Det engelske site, international{marketNote("en")}</option>
                </select>
                <p id="team-primary-hint" className={HINT}>
                  Står først på Om os og i kontaktkortet for det marked. Der er én pr. marked; den,
                  der har rollen nu, mister den. Kun for en person, der vises på siden.
                </p>
              </div>
            </div>
          </section>

          {/* Held in view from lg, where the form is taller than the screen.
              On a phone the panel's own bar is fixed to the bottom, and a
              sticky bar would sit under it. */}
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-brand-950/95 px-4 py-3 sm:px-5 lg:sticky lg:bottom-4 lg:z-10 lg:backdrop-blur">
            <button type="submit" disabled={sending} className={PRIMARY_BUTTON}>
              {sending ? "Gemmer …" : member ? "Gem ændringer" : "Opret person"}
            </button>
            <Link
              href="/admin/team"
              onClick={(event) => {
                if (dirty && !window.confirm("Ændringerne er ikke gemt. Gå tilbage alligevel?"))
                  event.preventDefault();
              }}
              className={BUTTON}
            >
              Tilbage til teamet
            </Link>
            <span role="status" className="text-sm text-paper/75">
              {dirty && !sending ? "Ændringer er ikke gemt endnu." : ""}
            </span>
          </div>
        </form>
        {after}
      </div>

      {preview}
    </div>
  );
}
