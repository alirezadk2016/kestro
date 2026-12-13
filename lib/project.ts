import type { Lang } from "./i18n";

// A deliberate launch gate, not an inference from a missing registration number.
export const project = { prelaunch: true } as const;

export const projectNotice: Record<
  Lang,
  { label: string; body: string; link: string; formLine: string }
> = {
  da: {
    label: "Under etablering",
    /* The forms' one line (12 December 2026): the full sentence above stood
       as a five-line box over every form and pushed the first field to the
       foot of a phone's first screen. Said once, with the way to the whole. */
    formLine: "Under etablering: vi tager imod uforpligtende forespørgsler, ikke ordrer.",
    body: "Kestro er et projekt under etablering, endnu ikke en registreret virksomhed. Siden er til præsentation og uforpligtende forespørgsler; vi modtager ikke ordrer eller betaling her.",
    link: "Status og vilkår",
  },
  en: {
    label: "Pre-launch",
    formLine: "Pre-launch: we take non-binding enquiries, not orders.",
    body: "Kestro is a project still being set up, not yet a registered business. This site is for presentation and non-binding enquiries; we do not accept orders or payments here.",
    link: "Status and terms",
  },
};

export const priceDisclaimer: Record<Lang, string> = {
  da: "Priserne er omtrentlige budgeteksempler, ikke bindende tilbud eller en bekræftelse på lager. Kontakt os for at afklare muligheder, tilgængelighed og en præcis pris, før I planlægger et køb.",
  en: "Prices are approximate budget examples, not binding offers or confirmation of stock. Contact us to discuss options, availability and a specific price before planning a purchase.",
};
