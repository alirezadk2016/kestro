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
