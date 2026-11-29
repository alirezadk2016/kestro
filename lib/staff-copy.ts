import type {
  AbsenceKind,
  AbsenceStatus,
  DayFlag,
  Employment,
  EventKind,
  EventSource,
} from "@/lib/staff-time";

/*
 * The time clock's words, in Danish and English (28 November 2026).
 *
 * Danish first, because the people clocking in work in Denmark and Norway;
 * English for anyone who reads it better. The choice is a cookie the screen
 * sets, so the office tablet and a phone can differ.
 */
export type StaffLang = "da" | "en";
export const STAFF_LANG_COOKIE = "kestro_staff_lang";
export const staffLang = (value: string | undefined): StaffLang => (value === "en" ? "en" : "da");

export const KIND_LABEL: Record<StaffLang, Record<EventKind, string>> = {
  da: {
    in: "Stemplet ind",
    out: "Stemplet ud",
    break_start: "Pause startet",
    break_end: "Pause afsluttet",
  },
  en: {
    in: "Clocked in",
    out: "Clocked out",
    break_start: "Break started",
    break_end: "Break ended",
  },
};

export const ACTION_LABEL: Record<StaffLang, Record<EventKind, string>> = {
  da: { in: "Stempl ind", out: "Stempl ud", break_start: "Start pause", break_end: "Afslut pause" },
  en: { in: "Clock in", out: "Clock out", break_start: "Start break", break_end: "End break" },
};

export const SOURCE_LABEL: Record<StaffLang, Record<EventSource, string>> = {
  da: { phone: "Telefon", terminal: "Kontorets stempelur", admin: "Rettet af leder" },
  en: { phone: "Phone", terminal: "Office clock", admin: "Corrected by manager" },
};

export const ABSENCE_LABEL: Record<StaffLang, Record<AbsenceKind, string>> = {
  da: {
    ferie: "Ferie",
    syg: "Sygdom",
    barn_syg: "Barns 1. sygedag",
    afspadsering: "Afspadsering",
    fri: "Fri uden løn",
  },
  en: {
    ferie: "Holiday",
    syg: "Sick",
    barn_syg: "Child's first sick day",
    afspadsering: "Time off in lieu",
    fri: "Unpaid leave",
  },
};

export const STATUS_LABEL: Record<StaffLang, Record<AbsenceStatus, string>> = {
  da: { requested: "Afventer", approved: "Godkendt", rejected: "Afvist" },
  en: { requested: "Pending", approved: "Approved", rejected: "Declined" },
};

export const FLAG_LABEL: Record<StaffLang, Record<DayFlag, string>> = {
  da: {
    missing_end: "Mangler udstempling",
    short_rest: "Under 11 timers hvile",
    long_shift: "Vagt over 13 timer",
    late: "Mødt for sent",
  },
  en: {
    missing_end: "Clock-out missing",
    short_rest: "Less than 11 hours' rest",
    long_shift: "Shift over 13 hours",
    late: "Late start",
  },
};

export const EMPLOYMENT_LABEL: Record<StaffLang, Record<Employment, string>> = {
  da: { fuldtid: "Fuldtid", deltid: "Deltid", timeloen: "Timelønnet" },
  en: { fuldtid: "Full time", deltid: "Part time", timeloen: "Hourly" },
};

export const STAFF_COPY = {
  da: {
    title: "Stempelur",
    tabsLabel: "Stempeluret",
    tabs: { stempl: "Stempl", timer: "Timer", fravaer: "Fravær", mig: "Mig" },
    addNote: "Tilføj en bemærkning",
    at: "kl.",
    missingEnd: (days: string) =>
      `Du stemplede ikke ud ${days}${days.endsWith(".") ? "" : "."} Sig til din leder, hvornår du gik, så retter de tiden.`,
    on: "den",
    and: "og",
    balanceShort: "Plus er overtid, minus er timer, du mangler.",
    balanceHow: "Sådan regnes saldoen",
    noHistory: "Intet registreret i denne måned.",
    meTitle: "Dig",
    username: "Brugernavn",
    numberLabel: "Medarbejdernummer",
    installTitle: "Stempeluret på din telefon",
    installLead:
      "Læg det på hjemmeskærmen, så åbner det med ét tryk. Første gang logger du ind igen i appen.",
    terminalThanks: "Tak",
    terminalReturn: "Skærmen går tilbage til navnene om lidt.",
    loginTitle: "Log ind på stempeluret",
    loginLead:
      "Brug dit medarbejdernummer eller brugernavn og din personlige PIN-kode på seks cifre. Du får dem af din leder.",
    number: "Medarbejdernummer eller brugernavn",
    pin: "PIN-kode",
    login: "Log ind",
    loginWrong: "Nummer, brugernavn eller PIN-kode passer ikke.",
    loginLocked:
      "For mange forkerte forsøg. Prøv igen om 15 minutter, eller bed din leder om en ny PIN-kode.",
    unavailable: "Stempeluret er ikke sat op endnu. Kontakt din leder.",
    logout: "Log ud",
    language: "English",
    statusOut: "Ikke stemplet ind",
    statusIn: "Stemplet ind siden",
    statusBreak: "På pause siden",
    stateIn: "Stemplet ind",
    stateBreak: "På pause",
    note: "Bemærkning til registreringen (valgfri)",
    notAllowed: "Det passer ikke med din status lige nu. Siden er opdateret.",
    error: "Det lykkedes ikke. Tjek forbindelsen, og prøv igen.",
    saved: "Registreret",
    today: "I dag",
    worked: "Arbejdet",
    breaks: "Pauser",
    noEvents: "Ingen registreringer i dag endnu.",
    week: "Denne uge",
    weekShort: "Uge",
    expected: "Normtid",
    balance: "Over-/undertid",
    balanceTitle: "Din saldo",
    balanceLead:
      "Arbejdet tid minus normtid, efter godkendt fravær, fra den dag stempeluret begyndte at tælle for dig. I dag tæller først med, når dagen er slut; indtil da kun som overtid. Plus er overtid, minus er tid til gode for firmaet.",
    absence: "Fravær",
    absenceLead:
      "Ferie, afspadsering og fri skal godkendes af din leder. Sygdom registreres med det samme.",
    kind: "Type",
    from: "Fra",
    to: "Til og med",
    halfDay: "Halv dag",
    absenceNote: "Bemærkning (valgfri)",
    send: "Send",
    cancel: "Træk tilbage",
    noAbsence: "Intet fravær registreret.",
    absenceProblem: {
      dates: "Tjek datoerne.",
      overlap: "Der er allerede fravær i den periode.",
      too_long: "Perioden er for lang. Kontakt din leder.",
      half_day: "En halv dag kan kun være én dato.",
      kind: "Vælg en type.",
      note: "Bemærkningen er for lang.",
    } as Record<string, string>,
    history: "Historik",
    previous: "Forrige måned",
    next: "Næste måned",
    date: "Dato",
    in: "Ind",
    out: "Ud",
    corrected: "Rettet",
    voided: "Annulleret",
    reason: "Begrundelse",
    pinTitle: "Skift PIN-kode",
    pinLead:
      "Seks cifre, ikke 123456 eller samme ciffer seks gange. Andre enheder bliver logget ud.",
    currentPin: "Nuværende PIN-kode",
    newPin: "Ny PIN-kode",
    pinSaved: "PIN-koden er skiftet.",
    pinWeak: "Vælg en PIN-kode, der er sværere at gætte.",
    pinWrong: "Den nuværende PIN-kode passer ikke.",
    privacyTitle: "Hvad registreres?",
    privacy: [
      "Når du stempler, gemmes tidspunktet fra Kestros server, hvilken slags enhed det skete fra (din telefon eller kontorets stempelur) og en eventuel bemærkning. Ikke hvor du er, og ikke din IP-adresse. Kun når en PIN-kode tastes forkert, gemmes netværksadressen i højst et døgn, uden navn, for at kunne stoppe gætteri.",
      "Registreringen sker, fordi arbejdsgivere i Danmark siden 1. juli 2024 skal registrere den daglige arbejdstid, og fordi den er grundlaget for løn, overtid og fravær.",
      "Du kan altid se alle dine registreringer her, også dem en leder har rettet, med begrundelsen. En rettelse sletter aldrig den oprindelige registrering.",
      "Registreringerne gemmes i fem år og slettes derefter.",
    ],
    holiday: "Helligdag",
    scheduleTitle: "Din arbejdstid",
    scheduleNone:
      "Ingen fast arbejdstid er sat. Normtiden er dine ugentlige timer fordelt på mandag til fredag:",
    scheduleHourly: "Du er timelønnet: der er ingen normtid, og dine timer er dem, du stempler.",
    scheduleOff: "Fri",
    plannedToday: "Planlagt i dag",
    perWeek: "timer om ugen",
    weekdays: ["søn", "man", "tir", "ons", "tor", "fre", "lør"],
    sessionExpired: "Du er blevet logget ud. Log ind igen.",
    terminalTitle: "Kontorets stempelur",
    terminalPick: "Tryk på dit navn",
    terminalPin: "Indtast din PIN-kode",
    terminalBack: "Tilbage",
    terminalClear: "Slet",
    terminalOk: "OK",
    terminalHello: "Hej",
    terminalTodaySoFar: "I dag indtil nu",
    terminalNotSetUp: "Denne enhed er ikke sat op som stempelur.",
    terminalNotSetUpLead:
      "En leder sætter den op fra panelet: Medarbejdere, Kontorets stempelur, Brug denne enhed.",
    terminalEmpty: "Der er ingen aktive medarbejdere endnu.",
  },
  en: {
    title: "Time clock",
    tabsLabel: "Time clock",
    tabs: { stempl: "Clock", timer: "Hours", fravaer: "Absence", mig: "Me" },
    addNote: "Add a note",
    at: "at",
    missingEnd: (days: string) =>
      `You did not clock out ${days}${days.endsWith(".") ? "" : "."} Tell your manager when you left, and they will correct it.`,
    on: "on",
    and: "and",
    balanceShort: "Plus is overtime, minus is hours you are short.",
    balanceHow: "How the balance is worked out",
    noHistory: "Nothing recorded this month.",
    meTitle: "You",
    username: "Username",
    numberLabel: "Employee number",
    installTitle: "The time clock on your phone",
    installLead:
      "Put it on your home screen so it opens with one tap. The first time, you sign in once more in the app.",
    terminalThanks: "Thank you",
    terminalReturn: "The screen goes back to the names in a moment.",
    loginTitle: "Sign in to the time clock",
    loginLead:
      "Use your employee number or username and your personal six-digit PIN. Your manager gives you both.",
    number: "Employee number or username",
    pin: "PIN",
    login: "Sign in",
    loginWrong: "The number, username or PIN is not right.",
    loginLocked:
      "Too many wrong attempts. Try again in 15 minutes, or ask your manager for a new PIN.",
    unavailable: "The time clock is not set up yet. Contact your manager.",
    logout: "Sign out",
    language: "Dansk",
    statusOut: "Not clocked in",
    statusIn: "Clocked in since",
    statusBreak: "On a break since",
    stateIn: "Clocked in",
    stateBreak: "On a break",
    note: "Note for this entry (optional)",
    notAllowed: "That does not match your status right now. The page has been refreshed.",
    error: "That did not work. Check the connection and try again.",
    saved: "Recorded",
    today: "Today",
    worked: "Worked",
    breaks: "Breaks",
    noEvents: "Nothing recorded today yet.",
    week: "This week",
    weekShort: "Week",
    expected: "Contracted",
    balance: "Over/under",
    balanceTitle: "Your balance",
    balanceLead:
      "Time worked minus contracted time, after approved absence, from the day the clock started counting for you. Today counts once the day is over; until then only as overtime. Plus is overtime, minus is time owed to the company.",
    absence: "Absence",
    absenceLead:
      "Holiday, time off in lieu and unpaid leave need your manager's approval. Sickness is recorded straight away.",
    kind: "Type",
    from: "From",
    to: "Up to and including",
    halfDay: "Half day",
    absenceNote: "Note (optional)",
    send: "Send",
    cancel: "Withdraw",
    noAbsence: "No absence recorded.",
    absenceProblem: {
      dates: "Check the dates.",
      overlap: "There is already absence in that period.",
      too_long: "The period is too long. Contact your manager.",
      half_day: "A half day can only be one date.",
      kind: "Choose a type.",
      note: "The note is too long.",
    } as Record<string, string>,
    history: "History",
    previous: "Previous month",
    next: "Next month",
    date: "Date",
    in: "In",
    out: "Out",
    corrected: "Corrected",
    voided: "Cancelled",
    reason: "Reason",
    pinTitle: "Change PIN",
    pinLead: "Six digits, not 123456 or one digit six times. Other devices are signed out.",
    currentPin: "Current PIN",
    newPin: "New PIN",
    pinSaved: "Your PIN has been changed.",
    pinWeak: "Choose a PIN that is harder to guess.",
    pinWrong: "The current PIN is not right.",
    privacyTitle: "What is recorded?",
    privacy: [
      "When you clock in or out, the time from Kestro's server is stored, with the kind of device it came from (your phone or the office clock) and any note. Not where you are, and not your IP address. Only when a PIN is typed wrong is the network address kept, for at most a day and without a name, to stop guessing.",
      "It is recorded because employers in Denmark have had to record daily working time since 1 July 2024, and because it is the basis for pay, overtime and absence.",
      "You can always see all your entries here, including those a manager has corrected, with the reason. A correction never deletes the original entry.",
      "Entries are kept for five years and then deleted.",
    ],
    holiday: "Public holiday",
    scheduleTitle: "Your working hours",
    scheduleNone:
      "No fixed working hours are set. Your contracted time is your weekly hours spread over Monday to Friday:",
    scheduleHourly:
      "You are paid by the hour: there is no contracted time, and your hours are the ones you clock.",
    scheduleOff: "Off",
    plannedToday: "Planned today",
    perWeek: "hours a week",
    weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    sessionExpired: "You have been signed out. Sign in again.",
    terminalTitle: "Office time clock",
    terminalPick: "Tap your name",
    terminalPin: "Enter your PIN",
    terminalBack: "Back",
    terminalClear: "Delete",
    terminalOk: "OK",
    terminalHello: "Hello",
    terminalTodaySoFar: "Today so far",
    terminalNotSetUp: "This device is not set up as a time clock.",
    terminalNotSetUpLead:
      "A manager sets it up from the panel: Employees, Office time clock, Use this device.",
    terminalEmpty: "There are no active employees yet.",
  },
} as const;

export type StaffCopy = (typeof STAFF_COPY)[StaffLang];

export function longDate(date: string, lang: StaffLang): string {
  return new Intl.DateTimeFormat(lang === "da" ? "da-DK" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}

export function shortDate(date: string, lang: StaffLang): string {
  return new Intl.DateTimeFormat(lang === "da" ? "da-DK" : "en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}

export function monthName(month: string, lang: StaffLang): string {
  return new Intl.DateTimeFormat(lang === "da" ? "da-DK" : "en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-15T12:00:00Z`));
}
