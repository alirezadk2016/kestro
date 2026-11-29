import type {
  AbsenceKind,
  AbsenceStatus,
  DayFlag,
  Deviation,
  ReasonCode,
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

/*
 * The reasons an employee picks when a clock event departs from the plan
 * (29 November 2026): two ready answers and a third to write, as the owner
 * asked. The text is what the manager reads beside the time.
 */
export const REASON_TEXT: Record<
  StaffLang,
  Record<Deviation, Record<Exclude<ReasonCode, "other">, string> & { title: string; lead: string }>
> = {
  da: {
    late: {
      title: "Du er {m} for sent",
      lead: "Vælg en grund. Din leder ser den ved tiden.",
      sorry: "Undskyld, jeg kom for sent",
      agreed: "Aftalt med min leder",
      extra: "Undskyld, jeg kom for sent",
    },
    early: {
      title: "Du går {m} før tid",
      lead: "Vælg en grund. Din leder ser den ved tiden.",
      sorry: "Undskyld, jeg går tidligere",
      agreed: "Aftalt med min leder",
      extra: "Undskyld, jeg går tidligere",
    },
    overtime: {
      title: "Du har arbejdet {m} ekstra",
      lead: "Ekstra tid tæller som overtid. Vælg en grund.",
      sorry: "Ekstra arbejde",
      agreed: "Aftalt med min leder",
      extra: "Ekstra arbejde",
    },
  },
  en: {
    late: {
      title: "You are {m} late",
      lead: "Choose a reason. Your manager sees it beside the time.",
      sorry: "Sorry, I am late",
      agreed: "Agreed with my manager",
      extra: "Sorry, I am late",
    },
    early: {
      title: "You are leaving {m} early",
      lead: "Choose a reason. Your manager sees it beside the time.",
      sorry: "Sorry, I am leaving early",
      agreed: "Agreed with my manager",
      extra: "Sorry, I am leaving early",
    },
    overtime: {
      title: "You have worked {m} extra",
      lead: "Extra time counts as overtime. Choose a reason.",
      sorry: "Extra work",
      agreed: "Agreed with my manager",
      extra: "Extra work",
    },
  },
};

export const REASON_OTHER: Record<
  StaffLang,
  { label: string; field: string; send: string; back: string }
> = {
  da: { label: "Anden grund", field: "Skriv grunden", send: "Gem og stempl", back: "Tilbage" },
  en: { label: "Another reason", field: "Write the reason", send: "Save and clock", back: "Back" },
};

export const DEVIATION_LABEL: Record<StaffLang, Record<Deviation, string>> = {
  da: { late: "For sent", early: "Gik før tid", overtime: "Ekstra tid" },
  en: { late: "Late", early: "Left early", overtime: "Extra time" },
};

/** What the manager reads beside a clock event that left the plan, or null. */
export function reasonLine(
  event: { deviation?: Deviation | null; reason?: ReasonCode | null; note?: string | null },
  lang: StaffLang,
): string | null {
  if (!event.deviation) return null;
  const label = DEVIATION_LABEL[lang][event.deviation];
  if (!event.reason) return label;
  const words =
    event.reason === "other"
      ? event.note || REASON_OTHER[lang].label
      : REASON_TEXT[lang][event.deviation][event.reason];
  return `${label}: ${words}`;
}

/** Øre as kroner: "4.125,00 kr." in Danish. */
export const kroner = (ore: number, lang: StaffLang) =>
  new Intl.NumberFormat(lang === "da" ? "da-DK" : "en-GB", {
    style: "currency",
    currency: "DKK",
    minimumFractionDigits: 2,
  }).format(ore / 100);

/** "25 min." or "1 t. 10 min." */
export function minutesInWords(minutes: number, lang: StaffLang): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (lang === "da") return h ? `${h} t.${m ? ` ${m} min.` : ""}` : `${m} min.`;
  return h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`;
}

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
    early: "Gået før tid",
    no_day_off: "7. dag i træk uden fridag",
  },
  en: {
    missing_end: "Clock-out missing",
    short_rest: "Less than 11 hours' rest",
    long_shift: "Shift over 13 hours",
    late: "Late start",
    early: "Left early",
    no_day_off: "7th day in a row without a day off",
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
    tabs: {
      stempl: "Stempl",
      vagter: "Vagter",
      timer: "Timer",
      anmod: "Anmodninger",
      beskeder: "Beskeder",
      mig: "Mig",
    },
    meOpen: "Dig og dine indstillinger",
    nextShift: "Næste vagt",
    noNextShift: "Ingen vagt planlagt de næste seks uger.",
    noNextShiftNorm:
      "Ingen vagter med tidspunkt. Du arbejder efter din normtid på hverdage, se planen herunder.",
    todayWord: "I dag",
    tomorrowWord: "I morgen",
    shiftsTitle: "Din vagtplan",
    shiftsLead:
      "Dine vagter uge for uge. Lederen lægger planen og sender den; du får besked, når den ændres.",
    shiftsFixed: "Fast arbejdstid",
    shiftsNorm: "Arbejdsdag",
    dayOff: "Fri",
    breakShort: "pause",
    minutesShort: "min.",
    weekWord: "Uge",
    previousWeek: "Forrige uge",
    nextWeek: "Næste uge",
    hoursShort: "timer",
    sickToday: "Syg i dag",
    sickConfirm: "Meld dig syg i dag?",
    sickYes: "Ja, meld mig syg",
    sickNo: "Fortryd",
    sickDone: "Du er meldt syg i dag. God bedring.",
    sickAlready: "Du er meldt syg i dag.",
    correctionTitle: "Ret en registrering",
    correctionLead:
      "Glemt at stemple, eller forkert tid? Skriv hvad der skete. Lederen godkender, og så står det i din tidsregistrering.",
    correctionWhat: "Hvad skal rettes",
    correctionTime: "Klokken",
    correctionDate: "Dato",
    correctionReason: "Begrundelse",
    correctionSend: "Send anmodning",
    correctionSent: "Anmodningen er sendt til din leder.",
    requestsTitle: "Dine anmodninger",
    requestsNone: "Ingen anmodninger endnu.",
    requestProblem: {
      kind: "Vælg hvad der skal rettes.",
      time: "Tjek dato og klokkeslæt.",
      future: "Tidspunktet ligger i fremtiden.",
      too_old: "Det er for længe siden. Skriv til din leder.",
      reason: "Skriv en kort begrundelse.",
      locked: "Måneden er allerede godkendt til løn. Skriv til din leder.",
      too_many: "Du har mange åbne anmodninger. Vent på svar.",
    } as Record<string, string>,
    messagesTitle: "Beskeder",
    messagesLead: "Skriv til din leder. Kun lederen kan læse det.",
    messagesNone: "Ingen beskeder endnu.",
    messagePlaceholder: "Skriv en besked",
    messageLabel: "Besked til din leder",
    messageSend: "Send",
    messageYou: "Dig",
    messageManager: "Leder",
    messageProblem: {
      length: "Skriv en besked på højst 2000 tegn.",
      too_many: "Du har sendt mange beskeder den sidste time. Prøv igen senere.",
    } as Record<string, string>,
    holidayTitle: "Ferie",
    holidayLeft: "dage tilbage",
    holidayEarned: "Optjent",
    holidayUsed: "Afholdt og godkendt",
    holidayAdjusted: "Rettet af leder",
    holidayPeriod: "Ferieåret",
    holidayLead: "2,08 dage for hver måned, du er ansat, 25 om året.",
    payTitle: "Løn",
    payLead: "Bruttoløn for dine registrerede timer: før skat, pension og eventuelle tillæg.",
    payRate: "Timeløn",
    payHours: "Timer",
    payToday: "Optjent i dag, før skat",
    payNone: "Din leder har ikke sat en timeløn endnu.",
    dataTitle: "Dine data",
    dataLead: "Hent alt, hvad stempeluret har gemt om dig, som én fil.",
    dataButton: "Hent mine data",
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
    loginIdentifier:
      "Skriv dit medarbejdernummer, fx 101, eller dit brugernavn. Dit navn virker ikke her.",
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
      locked: "Måneden er allerede godkendt til løn. Skriv til din leder.",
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
      "Dine vagter, anmodninger og beskeder til din leder gemmes også. Kun du og lederen kan læse dem. Får lederen en e-mail om, at der venter noget, står der kun hvad og fra hvem, aldrig hvad du har skrevet.",
      "Når I bytter vagter, kan dine kolleger se dine kommende vagter (dag og tid), og den kollega, du tilbyder en vagt, ser din besked. Dage, du melder, at du ikke kan, ser kun din leder.",
      "Registreringerne gemmes i fem år og slettes derefter. Under Mig kan du hente alt, hvad stempeluret har gemt om dig, som én fil.",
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
    planChanged: "Din vagtplan er opdateret",
    planNew: "Ny",
    badgeWaiting: "venter",
    badgeUnread: "ulæste",
    unavailableTitle: "Dage, du ikke kan",
    unavailableLead: "Din leder ser dem, når vagtplanen lægges. Fortryd en dag under ugen.",
    coworkers: "Også på vagt:",
    planChangedLead: "Se dine vagter herunder.",
    calendarLink: "Hent vagterne til din kalender",
    calendarHint: "Telefonens kalender lægger dem ind. Hent filen igen, når planen ændres.",
    swapOpen: "Byt eller giv væk",
    swapTitle: "Byt eller giv vagten væk",
    swapLead: "Din kollega skal sige ja, og din leder skal godkende. Indtil da er vagten din.",
    swapColleague: "Kollega",
    swapChoose: "Vælg en kollega",
    swapReturn: "Til gengæld",
    swapGiveAway: "Ingenting: giv vagten væk",
    swapNote: "Besked til kollegaen (valgfri)",
    swapSend: "Send tilbuddet",
    swapClose: "Annullér",
    swapSent: "Tilbuddet er sendt. Du får besked, når der er svar.",
    swapPending: "Vagten er tilbudt til en kollega.",
    swapCancel: "Træk tilbage",
    offersTitle: "Tilbud fra kolleger",
    offerText: "{name} tilbyder dig vagten {shift}",
    offerBack: "og vil have din vagt {shift}",
    offerYes: "Ja tak",
    offerNo: "Nej tak",
    offerAccepted: "Du har sagt ja. Lederen skal godkende byttet.",
    mySwapsTitle: "Dine vagtbytter",
    swapGive: "Din vagt {shift} til {name}",
    swapFor: "Din vagt {shift} for {name}s vagt {back}",
    swapStatus: {
      offered: "Venter på {name}",
      accepted: "Venter på lederen",
      approved: "Godkendt",
      rejected: "Afvist af lederen",
      declined: "{name} sagde nej",
      cancelled: "Trukket tilbage",
      expired: "Udløbet: dagen kom, før det blev afgjort",
    },
    unavailableMark: "Kan ikke",
    unavailableSet: "Du har meldt, at dagen ikke passer",
    unavailableClear: "Kan alligevel",
    swapProblem: {
      date: "Vælg en dag fra i morgen og otte uger frem.",
      shift: "Vagten er ændret i mellemtiden. Opdatér siden.",
      busy: "En af jer har allerede en vagt eller fri den dag.",
      open: "Du har allerede tilbudt den vagt.",
      staff: "Vælg en kollega.",
      length: "Beskeden er for lang.",
      planned: "Du har en vagt den dag. Spørg om fri under Anmodninger.",
      request: "Tilbuddet findes ikke længere.",
      error: "Det lykkedes ikke. Prøv igen om lidt.",
      week: "Byttet ville ændre en hel uges arbejdstid for en af jer. Spørg din leder.",
    },
  },
  en: {
    title: "Time clock",
    tabsLabel: "Time clock",
    tabs: {
      stempl: "Clock",
      vagter: "Shifts",
      timer: "Hours",
      anmod: "Requests",
      beskeder: "Messages",
      mig: "Me",
    },
    meOpen: "You and your settings",
    nextShift: "Next shift",
    noNextShift: "No shift planned in the next six weeks.",
    noNextShiftNorm:
      "No shifts with set times. You work your contracted hours on weekdays; see the plan below.",
    todayWord: "Today",
    tomorrowWord: "Tomorrow",
    shiftsTitle: "Your shift plan",
    shiftsLead:
      "Your shifts week by week. Your manager sets the plan and sends it; you are told when it changes.",
    shiftsFixed: "Fixed hours",
    shiftsNorm: "Working day",
    dayOff: "Off",
    breakShort: "break",
    minutesShort: "min",
    weekWord: "Week",
    previousWeek: "Previous week",
    nextWeek: "Next week",
    hoursShort: "hours",
    sickToday: "Sick today",
    sickConfirm: "Report sick today?",
    sickYes: "Yes, report sick",
    sickNo: "Cancel",
    sickDone: "You are reported sick today. Get well soon.",
    sickAlready: "You are reported sick today.",
    correctionTitle: "Correct an entry",
    correctionLead:
      "Forgot to clock, or a wrong time? Say what happened. Your manager approves it, and then it is in your timesheet.",
    correctionWhat: "What to correct",
    correctionTime: "Time",
    correctionDate: "Date",
    correctionReason: "Reason",
    correctionSend: "Send request",
    correctionSent: "The request has been sent to your manager.",
    requestsTitle: "Your requests",
    requestsNone: "No requests yet.",
    requestProblem: {
      kind: "Choose what to correct.",
      time: "Check the date and time.",
      future: "That time is in the future.",
      too_old: "That is too long ago. Write to your manager.",
      reason: "Write a short reason.",
      locked: "That month is already approved for payroll. Write to your manager.",
      too_many: "You have many open requests. Wait for an answer.",
    } as Record<string, string>,
    messagesTitle: "Messages",
    messagesLead: "Write to your manager. Only your manager can read it.",
    messagesNone: "No messages yet.",
    messagePlaceholder: "Write a message",
    messageLabel: "Message to your manager",
    messageSend: "Send",
    messageYou: "You",
    messageManager: "Manager",
    messageProblem: {
      length: "Write a message of at most 2000 characters.",
      too_many: "You have sent many messages in the last hour. Try again later.",
    } as Record<string, string>,
    holidayTitle: "Holiday",
    holidayLeft: "days left",
    holidayEarned: "Earned",
    holidayUsed: "Taken and approved",
    holidayAdjusted: "Corrected by manager",
    holidayPeriod: "Holiday year",
    holidayLead: "2.08 days for each month you are employed, 25 a year.",
    payTitle: "Pay",
    payLead: "Gross pay for your recorded hours: before tax, pension and any supplements.",
    payRate: "Hourly rate",
    payHours: "Hours",
    payToday: "Earned today, before tax",
    payNone: "Your manager has not set an hourly rate yet.",
    dataTitle: "Your data",
    dataLead: "Download everything the time clock holds about you, as one file.",
    dataButton: "Download my data",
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
    loginIdentifier:
      "Type your employee number, for example 101, or your username. Your name does not work here.",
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
      locked: "That month is already approved for payroll. Write to your manager.",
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
      "Your shifts, requests and messages to your manager are kept too. Only you and your manager can read them. When your manager is emailed that something is waiting, the email says only what and from whom, never what you wrote.",
      "For swapping shifts, your colleagues can see your coming shifts (day and time), and the colleague you offer a shift sees your message. Days you say you cannot work are seen only by your manager.",
      "Entries are kept for five years and then deleted. Under Me you can download everything the time clock holds about you, as one file.",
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
    planChanged: "Your shift plan has been updated",
    planNew: "New",
    badgeWaiting: "waiting",
    badgeUnread: "unread",
    unavailableTitle: "Days you cannot work",
    unavailableLead: "Your manager sees them when the plan is made. Undo a day in its week.",
    coworkers: "Also on shift:",
    planChangedLead: "See your shifts below.",
    calendarLink: "Add the shifts to your calendar",
    calendarHint: "Your phone's calendar adds them. Download the file again when the plan changes.",
    swapOpen: "Swap or give away",
    swapTitle: "Swap or give the shift away",
    swapLead:
      "Your colleague has to say yes and your manager has to approve. Until then the shift is yours.",
    swapColleague: "Colleague",
    swapChoose: "Choose a colleague",
    swapReturn: "In return",
    swapGiveAway: "Nothing: give the shift away",
    swapNote: "Message to your colleague (optional)",
    swapSend: "Send the offer",
    swapClose: "Cancel",
    swapSent: "The offer is sent. You will be told when there is an answer.",
    swapPending: "The shift is offered to a colleague.",
    swapCancel: "Take back",
    offersTitle: "Offers from colleagues",
    offerText: "{name} offers you the shift {shift}",
    offerBack: "and wants your shift {shift}",
    offerYes: "Yes, please",
    offerNo: "No, thanks",
    offerAccepted: "You said yes. Your manager has to approve the swap.",
    mySwapsTitle: "Your swaps",
    swapGive: "Your shift {shift} to {name}",
    swapFor: "Your shift {shift} for {name}'s shift {back}",
    swapStatus: {
      offered: "Waiting for {name}",
      accepted: "Waiting for your manager",
      approved: "Approved",
      rejected: "Declined by your manager",
      declined: "{name} said no",
      cancelled: "Taken back",
      expired: "Expired: the day came before it was decided",
    },
    unavailableMark: "Can't work",
    unavailableSet: "You said this day does not suit you",
    unavailableClear: "Can work after all",
    swapProblem: {
      date: "Choose a day from tomorrow up to eight weeks ahead.",
      shift: "The shift has changed meanwhile. Reload the page.",
      busy: "One of you already has a shift or time off that day.",
      open: "You have already offered that shift.",
      staff: "Choose a colleague.",
      length: "The message is too long.",
      planned: "You have a shift that day. Ask for time off under Requests.",
      request: "The offer no longer exists.",
      error: "That did not work. Try again in a moment.",
      week: "The swap would change a whole week's hours for one of you. Ask your manager.",
    },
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
