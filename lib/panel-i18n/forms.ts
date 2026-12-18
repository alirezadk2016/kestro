import type { Dict } from "./index";

/*
 * The employee form's words, shared by "new employee" and an employee's page
 * (components/staff/StaffFields.tsx and the two client parts beside it,
 * EmploymentHint and LeaveConfirm, which the browser downloads).
 */
export const FORMS: Dict = {
  Navn: ["Name", "نام"],
  "Stilling (valgfri)": ["Job title (optional)", "عنوان شغلی (اختیاری)"],
  Afdeling: ["Department", "بخش"],
  "Ingen afdeling": ["No department", "بدون بخش"],
  "Vælg afdelingen, så dens ledere og vagtplan får medarbejderen med.": [
    "Choose the department so its leaders and shift plan include the employee.",
    "بخش را انتخاب کنید تا مدیران و برنامه‌ی شیفت آن بخش، این کارمند را هم داشته باشند.",
  ],
  Ansættelse: ["Employment", "نوع استخدام"],
  "(ingen normtid)": ["(no contracted hours)", "(بدون ساعت موظف)"],
  "E-mail": ["Email", "ایمیل"],
  "Påkrævet. Invitationen og koden til en glemt PIN-kode går kun hertil.": [
    "Required. The invitation and the code for a forgotten PIN go only here.",
    "الزامی است. دعوت‌نامه و کد پین فراموش‌شده فقط به همین نشانی فرستاده می‌شود.",
  ],
  "Telefon (valgfri)": ["Phone (optional)", "تلفن (اختیاری)"],
  "Pårørende (valgfri)": ["Emergency contact (optional)", "فرد تماس اضطراری (اختیاری)"],
  "Pårørendes telefon (valgfri)": [
    "Emergency contact's phone (optional)",
    "تلفن تماس اضطراری (اختیاری)",
  ],
  "Ansat i": ["Employed in", "محل استخدام"],
  "Danmark (danske helligdage)": [
    "Denmark (Danish public holidays)",
    "دانمارک (تعطیلات رسمی دانمارک)",
  ],
  "Norge (norske helligdage)": ["Norway (Norwegian public holidays)", "نروژ (تعطیلات رسمی نروژ)"],
  "Timer om ugen": ["Hours a week", "ساعت در هفته"],
  "{time} efter den faste arbejdstid": [
    "{time} from the fixed working hours",
    "{time} طبق ساعت کاری ثابت",
  ],
  "Timeløn i kr. (valgfri)": ["Hourly rate in kroner (optional)", "دستمزد ساعتی به کرون (اختیاری)"],
  "fx 165,00": ["e.g. 165.00", "مثلاً ۱۶۵٫۰۰"],
  "Første arbejdsdag": ["First working day", "اولین روز کاری"],
  "Sidste arbejdsdag (valgfri)": ["Last working day (optional)", "آخرین روز کاری (اختیاری)"],
  "Sat til deltid, fordi {hours} timer om ugen er under fuld tid. Vælg fuldtid igen, hvis kontrakten siger det.":
    [
      "Set to part time, because {hours} hours a week is under full time. Choose full time again if the contract says so.",
      "به پاره‌وقت تغییر کرد، چون {hours} ساعت در هفته کمتر از تمام‌وقت است. اگر قرارداد تمام‌وقت است، دوباره آن را انتخاب کنید.",
    ],
  "Fuldtid er {full} timer om ugen; {hours} timer er deltid.": [
    "Full time is {full} hours a week; {hours} hours is part time.",
    "تمام‌وقت {full} ساعت در هفته است؛ {hours} ساعت پاره‌وقت حساب می‌شود.",
  ],
  "Skift til deltid": ["Switch to part time", "تغییر به پاره‌وقت"],
  "{name} er fratrådt: alle telefoner logges ud, og stemplingen lukkes, og rollen som leder ophører for altid.":
    [
      "{name} has left: every phone is signed out, clocking in is closed, and the leader role ends for good.",
      "همکاری {name} پایان یافته است: از همه‌ی تلفن‌ها خارج می‌شود، ثبت تردد برایش بسته می‌شود و نقش مدیر بخش برای همیشه پایان می‌یابد.",
    ],
  "{name} er fratrådt: alle telefoner logges ud, og stemplingen lukkes.": [
    "{name} has left: every phone is signed out, and clocking in is closed.",
    "همکاری {name} پایان یافته است: از همه‌ی تلفن‌ها خارج می‌شود و ثبت تردد برایش بسته می‌شود.",
  ],
  "Den planlagte vagt efter i dag bliver en ledig vagt i afdelingen.": [
    "The planned shift after today becomes an open shift in the department.",
    "شیفت برنامه‌ریزی‌شده‌ی بعد از امروز، شیفت آزاد بخش می‌شود.",
  ],
  "De {n} planlagte vagter efter i dag bliver ledige vagter i afdelingen.": [
    "The {n} planned shifts after today become open shifts in the department.",
    "{n} شیفت برنامه‌ریزی‌شده‌ی بعد از امروز، شیفت آزاد بخش می‌شوند.",
  ],
  Sprog: ["Language", "زبان"],
  "Ny medarbejder": ["New employee", "کارمند جدید"],
  "Medarbejderen får et nummer, et brugernavn ud fra navnet og en PIN-kode på seks cifre. PIN-koden vises én gang, på næste side. Fast arbejdstid sætter du bagefter på medarbejderens side.":
    [
      "The employee gets a number, a username from the name and a six-digit PIN. The PIN is shown once, on the next page. You set fixed working hours afterwards on the employee's page.",
      "کارمند یک شماره، یک نام کاربری ساخته‌شده از نامش و یک پین شش‌رقمی می‌گیرد. پین فقط یک بار، در صفحه‌ی بعد، نشان داده می‌شود. ساعت کاری ثابت را بعداً در صفحه‌ی کارمند تعیین می‌کنید.",
    ],
  "Send en invitation på e-mail": ["Send an invitation by email", "ارسال دعوت‌نامه با ایمیل"],
  "Med stempelurets adresse, nummeret og en kode, så medarbejderen selv vælger sin PIN-kode. Koden gælder i syv dage.":
    [
      "With the time clock's address, the number and a code, so the employee chooses their own PIN. The code is valid for seven days.",
      "همراه نشانی سامانه‌ی حضور و غیاب، شماره‌ی کارمند و یک کد، تا کارمند خودش پینش را انتخاب کند. کد تا هفت روز معتبر است.",
    ],
  "Opret medarbejder": ["Create employee", "ساختن کارمند"],
};
