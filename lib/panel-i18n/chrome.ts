import type { Dict } from "./index";

/*
 * The panel's own frame (sidebar, the phone's bar and menu, the account box,
 * the search, the shared-password notice) while the staff section is open
 * (18 December 2026, the owner: in Persian the section must read as if the
 * whole site were Persian). Elsewhere in the panel the frame stays Danish.
 *
 * The enquiry inbox is "Beskeder" in Danish, and so is the staff section's
 * own messages view; here the inbox is named for what it is, so the two are
 * not one word on one screen.
 */
export const CHROME: Dict = {
  "Gå til indhold": ["Skip to content", "رفتن به محتوای صفحه"],
  "Kestro administration": ["Kestro administration", "مدیریت Kestro"],
  "Kestro admin – oversigt": ["Kestro admin – overview", "مدیریت Kestro – نمای کلی"],
  Administration: ["Administration", "مدیریت"],
  "Beskeder|indbakke": ["Inbox", "صندوق پیام‌ها"],
  Medarbejdere: ["Staff", "کارکنان"],
  Oversigt: ["Overview", "نمای کلی"],
  Trafik: ["Traffic", "بازدید سایت"],
  "Google & SEO": ["Google & SEO", "گوگل و سئو"],
  Team: ["Team", "تیم"],
  System: ["System", "سیستم"],
  Arbejde: ["Work", "کار روزانه"],
  Panel: ["Panel", "پنل"],
  Menu: ["Menu", "منو"],
  "Menu · {section}": ["Menu · {section}", "منو، {section}"],
  "Alle sektioner": ["All sections", "همه‌ی بخش‌ها"],
  "Flere sektioner": ["More sections", "بخش‌های دیگر"],
  "Luk menu": ["Close menu", "بستن منو"],
  "Søg i hele panelet": ["Search the whole panel", "جست‌وجو در کل پنل"],
  "Søg i panelet": ["Search the panel", "جست‌وجو در پنل"],
  /* The panel's own screens for a missing page, a failed one and one that
     is still loading, in the frame's language (19 December 2026: a deleted
     employee's page said «Findes ikke» inside the Persian frame). */
  "Findes ikke": ["Not found", "پیدا نشد"],
  "Siden findes ikke, eller det, den viste, er slettet. Brug søgningen, eller gå til oversigten.": [
    "The page does not exist, or what it showed has been deleted. Use the search, or go to the overview.",
    "این صفحه وجود ندارد یا آنچه نشان می‌داد حذف شده است. از جست‌وجو استفاده کنید یا به نمای کلی بروید.",
  ],
  Oversigten: ["The overview", "نمای کلی"],
  "Arbejdsrummet kunne ikke åbnes": ["The workspace could not open", "این صفحه باز نشد"],
  "Prøv at hente siden igen. En afbrudt visning betyder ikke, at en besked eller handling er blevet gemt.": [
    "Try loading the page again. An interrupted view does not mean that a message or an action was saved.",
    "صفحه را دوباره بارگیری کنید. نیمه‌کاره ماندن نمایش به این معنا نیست که پیامی یا کاری ذخیره شده است.",
  ],
  "Prøv igen": ["Try again", "دوباره امتحان کنید"],
  "Henter siden…": ["Loading the page…", "در حال بارگیری صفحه…"],
  /* The panel's search page, which the frame's search box opens
     (19 December 2026: in Persian it opened a Danish page). */
  Søg: ["Search", "جست‌وجو"],
  "Beskeder, kontakter, medarbejdere og teamet på én gang.": [
    "Messages, contacts, staff and the team at once.",
    "پیام‌ها، مخاطبان، کارکنان و تیم، یک‌جا.",
  ],
  "Søg efter navn, e-mail, telefon, nummer eller tekst": [
    "Search by name, email, phone, number or text",
    "جست‌وجو با نام، ایمیل، تلفن، شماره یا متن",
  ],
  "Navn, e-mail, telefon, nummer eller tekst": [
    "Name, email, phone, number or text",
    "نام، ایمیل، تلفن، شماره یا متن",
  ],
  "Intet fundet for “{q}”.": ["Nothing found for “{q}”.", "برای «{q}» چیزی پیدا نشد."],
  "{n} resultat for “{q}”": ["{n} result for “{q}”", "{n} نتیجه برای «{q}»"],
  "{n} resultater for “{q}”": ["{n} results for “{q}”", "{n} نتیجه برای «{q}»"],
  Kontakter: ["Contacts", "مخاطبان"],
  "Teamet på sitet": ["The team on the site", "تیم وب‌سایت"],
  "Se alle": ["See all", "دیدن همه"],
  "(fratrådt)": ["(left)", "(جداشده)"],
  "Nr. {n}": ["No. {n}", "شماره‌ی {n}"],
  "{n} besked": ["{n} message", "{n} پیام"],
  "{n} beskeder": ["{n} messages", "{n} پیام"],
  "Skriv et navn, en e-mailadresse, et telefonnummer, et medarbejdernummer eller et ord fra en besked.": [
    "Type a name, an email address, a phone number, an employee number or a word from a message.",
    "یک نام، نشانی ایمیل، شماره‌ی تلفن، شماره‌ی کارمند یا واژه‌ای از یک پیام بنویسید.",
  ],
  "{date} kl. {time}": ["{date} at {time}", "{date}، ساعت {time}"],
  "{n} nye beskeder": ["{n} new messages", "{n} پیام تازه"],
  "{name}, {role}. Min konto": ["{name}, {role}. My account", "{name}، {role}. حساب من"],
  "Se sitet": ["View site", "دیدن سایت"],
  "Se sitet (åbner i ny fane)": ["View site (opens in a new tab)", "دیدن سایت (در زبانه‌ای تازه)"],
  "Log ud": ["Sign out", "خروج"],
  "Fælles adgangskode": ["Shared password", "رمز مشترک"],
  "Fælles adgang": ["Shared access", "دسترسی مشترک"],
  Ejer: ["Owner", "مالک"],
  Kontor: ["Office", "دفتر"],
  "Kun læse": ["Read only", "فقط خواندن"],
  "Du er logget ind med den fælles adgangskode, og handlinger bærer intet navn.": [
    "You are signed in with the shared password, so what you do carries no name.",
    "با رمز مشترک وارد شده‌اید؛ کارهایی که انجام می‌دهید به نام هیچ‌کس ثبت نمی‌شود.",
  ],
  "Opret din egen konto": ["Create your own account", "حساب شخصی خودتان را بسازید"],
};
