import type { Dict } from "./index";

/*
 * Accounts and the sign-in (19 December 2026, the owner: in Persian, "Opret
 * din egen konto" opened a Danish page). The accounts page, the sign-in
 * screens and their steps, the messages they leave behind, and the words
 * the account functions answer with, in the panel's language. A sentence
 * the functions return is looked up by its Danish words; one that is not
 * here stays Danish rather than vanish.
 */
export const ACCOUNTS: Dict = {
  /* The accounts page */
  "Konti og adgang": ["Accounts and access", "حساب‌ها و دسترسی"],
  System: ["System", "سیستم"],
  Sprog: ["Language", "زبان"],
  Medarbejdere: ["Staff", "کارکنان"],
  "Hver person har sin egen konto med adgangskode og en kode fra telefonen. Panelet logger ud efter {idle} minutter uden brug og efter {hours} timer i alt.":
    [
      "Everyone has their own account, with a password and a code from their phone. The panel signs you out after {idle} minutes unused and after {hours} hours in all.",
      "هر نفر حساب کاربری خودش را دارد، با رمز عبور و کدی از گوشی. پنل پس از {idle} دقیقه بی‌استفاده ماندن، و در مجموع پس از {hours} ساعت، شما را خارج می‌کند.",
    ],
  "Til System": ["To System", "رفتن به سیستم"],
  "Tilbage til medarbejderne": ["Back to staff", "بازگشت به کارکنان"],
  "Invitationslink til {name}": ["Invitation link for {name}", "پیوند دعوت برای {name}"],
  "Invitationslink til den nye konto": ["Invitation link for the new account", "پیوند دعوت برای حساب تازه"],
  "Giv linket til personen selv, for eksempel i en sikker besked. Det virker én gang og i syv dage, og det vises kun her i to minutter.":
    [
      "Give the link to the person themselves, in a secure message for example. It works once and for seven days, and it is shown here for two minutes only.",
      "پیوند را به خود آن شخص بدهید، مثلاً در یک پیام امن. فقط یک بار و تا هفت روز کار می‌کند و فقط دو دقیقه همین‌جا دیده می‌شود.",
    ],
  "Panelet har ingen database, så der kan ikke oprettes konti. Den fælles adgangskode er den eneste vej ind.":
    [
      "The panel has no database, so no accounts can be created. The shared password is the only way in.",
      "پنل پایگاه داده ندارد، پس حسابی ساخته نمی‌شود. رمز مشترک تنها راه ورود است.",
    ],
  "Opret din egen ejerkonto": ["Create your own owner account", "حساب مالک خودتان را بسازید"],
  "Du er logget ind med den fælles adgangskode. Når den første ejer har valgt sin adgangskode, virker den fælles ikke længere, og hver handling i panelet bærer et navn.":
    [
      "You are signed in with the shared password. Once the first owner has chosen a password, the shared one stops working, and every action in the panel carries a name.",
      "با رمز مشترک وارد شده‌اید. وقتی نخستین مالک رمز عبور خودش را انتخاب کند، رمز مشترک دیگر کار نمی‌کند و هر کاری در پنل به نام کسی ثبت می‌شود.",
    ],
  "Dit navn": ["Your name", "نام شما"],
  "Din e-mail": ["Your email", "ایمیل شما"],
  "Opret ejerkontoen": ["Create the owner account", "ساختن حساب مالک"],
  "Du får et link på e-mail. Åbn det, vælg din adgangskode, og sæt koden op på telefonen.": [
    "You get a link by email. Open it, choose your password, and set up the code on your phone.",
    "پیوندی با ایمیل برایتان می‌آید. آن را باز کنید، رمز عبورتان را انتخاب کنید و کد را روی گوشی راه بیندازید.",
  ],
  "Linket vises her bagefter. Åbn det, vælg din adgangskode, og sæt koden op på telefonen.": [
    "The link is shown here afterwards. Open it, choose your password, and set up the code on your phone.",
    "پیوند پس از این همین‌جا نشان داده می‌شود. آن را باز کنید، رمز عبورتان را انتخاب کنید و کد را روی گوشی راه بیندازید.",
  ],
  "Min konto": ["My account", "حساب من"],
  "{name}, {email}. Rolle: {role}.": ["{name}, {email}. Role: {role}.", "{name}، {email}. نقش: {role}."],
  "Du er logget ind på én enhed.": ["You are signed in on one device.", "روی یک دستگاه وارد شده‌اید."],
  "Du er logget ind på {n} enheder.": ["You are signed in on {n} devices.", "روی {n} دستگاه وارد شده‌اید."],
  "Log ud på de andre enheder": ["Sign out on the other devices", "خروج از دستگاه‌های دیگر"],
  "QR-kode til godkendelsesappen": ["QR code for the authenticator app", "کد کیوآر برای برنامه‌ی احراز هویت"],
  "Scan koden i godkendelsesappen, eller skriv nøglen {key}. Skriv så de seks cifre.": [
    "Scan the code in the authenticator app, or type the key {key}. Then type the six digits.",
    "کد را با برنامه‌ی احراز هویت اسکن کنید یا کلید {key} را در آن وارد کنید. سپس شش رقم را بنویسید.",
  ],
  "Kode fra appen": ["Code from the app", "کد برنامه"],
  "Slå koden til": ["Turn the code on", "فعال کردن کد"],
  "Skift adgangskode": ["Change password", "تغییر رمز عبور"],
  "Nuværende adgangskode": ["Current password", "رمز عبور فعلی"],
  "Ny adgangskode": ["New password", "رمز عبور تازه"],
  "Mindst {n} tegn.": ["At least {n} characters.", "دست‌کم {n} نویسه."],
  "Gentag den nye": ["Repeat the new one", "تکرار رمز تازه"],
  "Gem den nye adgangskode": ["Save the new password", "ذخیره‌ی رمز عبور تازه"],
  "Ny telefon": ["New phone", "گوشی تازه"],
  "Har du fået en ny telefon, så sæt koden op igen. Den gamle kode holder op med at virke med det samme.":
    [
      "If you have a new phone, set up the code again. The old code stops working at once.",
      "اگر گوشی تازه گرفته‌اید، کد را دوباره راه بیندازید. کد قبلی همان لحظه از کار می‌افتد.",
    ],
  "Jeg har den nye telefon ved hånden.": ["I have the new phone at hand.", "گوشی تازه همراهم است."],
  "Sæt en ny kode op": ["Set up a new code", "راه‌اندازی کد تازه"],
  Konti: ["Accounts", "حساب‌ها"],
  "En ændret rolle eller en slukket konto logger personen ud med det samme.": [
    "A changed role or a switched-off account signs the person out at once.",
    "با تغییر نقش یا غیرفعال شدن حساب، آن شخص همان لحظه از پنل خارج می‌شود.",
  ],
  "(dig)": ["(you)", "(شما)"],
  Slukket: ["Switched off", "غیرفعال"],
  "Inviteret, ikke logget ind endnu": ["Invited, not signed in yet", "دعوت شده، هنوز وارد نشده"],
  "Mangler kode på telefonen": ["No code on the phone yet", "کد گوشی هنوز راه نیفتاده"],
  "Sidst logget ind {when}": ["Last signed in {when}", "آخرین ورود: {when}"],
  "Aldrig logget ind": ["Never signed in", "هرگز وارد نشده"],
  "Rolle for {name}": ["Role for {name}", "نقش {name}"],
  Ejer: ["Owner", "مالک"],
  Kontor: ["Office", "دفتر"],
  "Kun læse": ["Read only", "فقط خواندن"],
  "Alt, også konti, backup og sletning for altid.": [
    "Everything, accounts, backup and permanent deletion included.",
    "همه‌چیز، از جمله حساب‌ها، پشتیبان‌گیری و حذف همیشگی.",
  ],
  "Beskeder, kunder, medarbejdere og sitet. Ikke konti eller backup.": [
    "Messages, customers, staff and the site. Not accounts or backup.",
    "پیام‌ها، مشتریان، کارکنان و وب‌سایت. نه حساب‌ها و نه پشتیبان‌گیری.",
  ],
  "Ser alt i panelet, men ændrer intet.": [
    "Sees everything in the panel but changes nothing.",
    "همه‌چیز پنل را می‌بیند، اما چیزی را تغییر نمی‌دهد.",
  ],
  Aktiv: ["Active", "فعال"],
  Gem: ["Save", "ذخیره"],
  "Nulstil kode": ["Reset code", "بازنشانی کد"],
  "Send invitationen igen": ["Send the invitation again", "ارسال دوباره‌ی دعوت‌نامه"],
  "Ny konto": ["New account", "حساب تازه"],
  Navn: ["Name", "نام"],
  "E-mail": ["Email", "ایمیل"],
  Rolle: ["Role", "نقش"],
  "Opret og send invitation": ["Create and send invitation", "ساختن و ارسال دعوت‌نامه"],
  "Mail er ikke sat op, så invitationslinket vises her i to minutter.": [
    "Mail is not set up, so the invitation link is shown here for two minutes.",
    "ایمیل راه‌اندازی نشده است، پس پیوند دعوت دو دقیقه همین‌جا نشان داده می‌شود.",
  ],
  "Hvem gjorde hvad": ["Who did what", "چه کسی چه کرد"],
  "Log ind, konti og backup. Ændringer på beskeder og medarbejdere står ved den besked eller medarbejder, de hører til, med navnet på den, der lavede dem.":
    [
      "Sign-ins, accounts and backup. Changes to messages and staff are listed with the message or employee they belong to, with the name of whoever made them.",
      "ورودها، حساب‌ها و پشتیبان‌گیری. تغییرهای پیام‌ها و کارکنان کنار همان پیام یا کارمند، با نام کسی که انجامشان داده، ثبت می‌شود.",
    ],
  "Intet logget endnu.": ["Nothing logged yet.", "هنوز چیزی ثبت نشده است."],
  "{date} kl. {time}": ["{date} at {time}", "{date}، ساعت {time}"],

  /* The log, as the account functions write it (ACCOUNT_ACTION_LABEL) */
  "Oprettede en konto": ["Created an account", "حسابی ساخت"],
  "Sendte en ny invitation": ["Sent a new invitation", "دعوت‌نامه‌ی تازه‌ای فرستاد"],
  "Tog imod invitationen": ["Accepted the invitation", "دعوت را پذیرفت"],
  "Ændrede en konto": ["Changed an account", "حسابی را تغییر داد"],
  "Nulstillede en kode": ["Reset a code", "کدی را بازنشانی کرد"],
  "Satte en ny kode op": ["Set up a new code", "کد تازه‌ای راه انداخت"],
  "Skiftede adgangskode": ["Changed password", "رمز عبورش را تغییر داد"],
  "Valgte ny adgangskode via link": ["Chose a new password by link", "با پیوند، رمز عبور تازه انتخاب کرد"],
  "Bad om et link til ny adgangskode": ["Asked for a new-password link", "پیوند رمز عبور تازه خواست"],
  "Loggede ud på andre enheder": ["Signed out on other devices", "از دستگاه‌های دیگر خارج شد"],
  "Loggede ind": ["Signed in", "وارد شد"],
  "Loggede ind med den fælles adgangskode": ["Signed in with the shared password", "با رمز مشترک وارد شد"],
  "Kontoen blev låst efter forkerte forsøg": [
    "Account locked after wrong attempts",
    "حساب پس از تلاش‌های نادرست قفل شد",
  ],
  "Loggede ud": ["Signed out", "خارج شد"],
  "Hentede en fuld backup": ["Downloaded a full backup", "پشتیبان کامل را دریافت کرد"],
  /* What a log line says after its action */
  "rolle {role}": ["role {role}", "نقش {role}"],
  aktiveret: ["switched on", "فعال شد"],
  deaktiveret: ["switched off", "غیرفعال شد"],
  "navn {name}": ["name {name}", "نام {name}"],
  "{tables} tabeller, {rows} rækker": ["{tables} tables, {rows} rows", "{tables} جدول، {rows} ردیف"],
  "{browser} på {os}": ["{browser} on {os}", "{browser} روی {os}"],
  "iPhone eller iPad": ["iPhone or iPad", "آیفون یا آیپد"],
  "Ukendt enhed": ["Unknown device", "دستگاه ناشناخته"],

  /* What a button on the page answers */
  "Invitationen er sendt til {email}. Linket virker i syv dage.": [
    "The invitation is sent to {email}. The link works for seven days.",
    "دعوت‌نامه به {email} فرستاده شد. پیوند تا هفت روز کار می‌کند.",
  ],
  "Kontoen er oprettet. Mailen kunne ikke sendes, så linket står herunder i to minutter.": [
    "The account is created. The mail could not be sent, so the link is shown below for two minutes.",
    "حساب ساخته شد. ایمیل فرستاده نشد، پس پیوند دو دقیقه همین پایین دیده می‌شود.",
  ],
  "Kontoen findes ikke.": ["The account does not exist.", "این حساب وجود ندارد."],
  "Kontoen er gemt. Personen logges ud og ind igen.": [
    "The account is saved. The person is signed out and signs in again.",
    "حساب ذخیره شد. آن شخص از پنل خارج می‌شود و دوباره وارد می‌شود.",
  ],
  "Koden er nulstillet. Personen sætter en ny op ved næste login.": [
    "The code is reset. The person sets up a new one at the next sign-in.",
    "کد بازنشانی شد. آن شخص در ورود بعدی کد تازه‌ای راه می‌اندازد.",
  ],
  "Personen har allerede valgt sin adgangskode.": [
    "The person has already chosen a password.",
    "این شخص رمز عبورش را از پیش انتخاب کرده است.",
  ],
  "En ny invitation er sendt. Den gamle virker ikke længere.": [
    "A new invitation is sent. The old one no longer works.",
    "دعوت‌نامه‌ی تازه فرستاده شد. دعوت‌نامه‌ی قبلی دیگر کار نمی‌کند.",
  ],
  "Mailen kunne ikke sendes, så linket står herunder i to minutter.": [
    "The mail could not be sent, so the link is shown below for two minutes.",
    "ایمیل فرستاده نشد، پس پیوند دو دقیقه همین پایین دیده می‌شود.",
  ],
  "Den fælles adgangskode har ingen konto. Opret din egen her.": [
    "The shared password has no account. Create your own here.",
    "رمز مشترک حساب ندارد. حساب خودتان را همین‌جا بسازید.",
  ],
  "De to nye adgangskoder er ikke ens.": ["The two new passwords are not the same.", "دو رمز عبور تازه یکسان نیستند."],
  "Adgangskoden er skiftet. Dine andre enheder er logget ud.": [
    "The password is changed. Your other devices are signed out.",
    "رمز عبور تغییر کرد. دستگاه‌های دیگرتان از پنل خارج شدند.",
  ],
  "Du er logget ud på alle andre enheder.": [
    "You are signed out on every other device.",
    "از همه‌ی دستگاه‌های دیگر خارج شدید.",
  ],
  "Den gamle kode virker ikke længere. Sæt den nye op nedenfor.": [
    "The old code no longer works. Set up the new one below.",
    "کد قبلی دیگر کار نمی‌کند. کد تازه را همین پایین راه بیندازید.",
  ],
  "Koden er slået til.": ["The code is on.", "کد فعال شد."],
  "For mange forkerte koder. Prøv igen om 15 minutter.": [
    "Too many wrong codes. Try again in 15 minutes.",
    "کدهای نادرست زیادی وارد شد. ۱۵ دقیقه‌ی دیگر دوباره امتحان کنید.",
  ],
  "Koden passer ikke. Skriv de seks cifre, appen viser lige nu.": [
    "The code does not match. Type the six digits the app shows right now.",
    "کد درست نیست. شش رقمی را که برنامه همین حالا نشان می‌دهد بنویسید.",
  ],
  /* What the account functions answer (lib/admin-accounts.ts) */
  "Adgangskoden skal have mindst {n} tegn.": [
    "The password must have at least {n} characters.",
    "رمز عبور باید دست‌کم {n} نویسه داشته باشد.",
  ],
  "Adgangskoden må højst have 200 tegn.": [
    "The password may have at most 200 characters.",
    "رمز عبور حداکثر ۲۰۰ نویسه می‌تواند داشته باشد.",
  ],
  "Adgangskoden må ikke indeholde din e-mailadresse.": [
    "The password may not contain your email address.",
    "رمز عبور نباید نشانی ایمیل شما را در خود داشته باشد.",
  ],
  "Adgangskoden må ikke være ét tegn gentaget.": [
    "The password may not be one character repeated.",
    "رمز عبور نباید فقط یک نویسه‌ی تکراری باشد.",
  ],
  "Panelet har ingen database.": ["The panel has no database.", "پنل پایگاه داده ندارد."],
  "Linket er brugt eller udløbet. Bed om et nyt.": [
    "The link is used or expired. Ask for a new one.",
    "این پیوند استفاده شده یا منقضی شده است. پیوند تازه‌ای بخواهید.",
  ],
  "Skriv personens navn.": ["Type the person's name.", "نام شخص را بنویسید."],
  "Skriv en gyldig e-mailadresse.": ["Type a valid email address.", "یک نشانی ایمیل درست بنویسید."],
  "Vælg en rolle.": ["Choose a role.", "یک نقش انتخاب کنید."],
  "Der findes allerede en konto med den e-mailadresse.": [
    "There is already an account with that email address.",
    "با این نشانی ایمیل از پیش حسابی وجود دارد.",
  ],
  "Der skal være mindst én aktiv ejer, der har valgt sin adgangskode.": [
    "There must be at least one active owner who has chosen a password.",
    "دست‌کم یک مالک فعال که رمز عبورش را انتخاب کرده باید باقی بماند.",
  ],
  "Din egen kode nulstilles under Min konto.": [
    "Your own code is reset under My account.",
    "کد خودتان را در «حساب من» بازنشانی کنید.",
  ],
  "Den fælles adgangskode ændres i Vercel.": [
    "The shared password is changed in Vercel.",
    "رمز مشترک در تنظیمات میزبان سایت تغییر می‌کند.",
  ],
  "Den nuværende adgangskode er forkert.": ["The current password is wrong.", "رمز عبور فعلی نادرست است."],
  "Kun den fælles adgangskode opretter den første ejer.": [
    "Only the shared password creates the first owner.",
    "نخستین مالک را فقط با رمز مشترک می‌توان ساخت.",
  ],

  /* The sign-in */
  "Skriv koden fra din telefon": ["Type the code from your phone", "کد گوشی‌تان را بنویسید"],
  "Sæt koden op på din telefon": ["Set up the code on your phone", "کد را روی گوشی‌تان راه بیندازید"],
  "Vælg en ny adgangskode": ["Choose a new password", "رمز عبور تازه‌ای انتخاب کنید"],
  "Velkommen, {name}": ["Welcome, {name}", "{name}، خوش آمدید"],
  "Panelet er ikke sat op": ["The panel is not set up", "پنل راه‌اندازی نشده است"],
  "Log ind": ["Sign in", "ورود"],
  Administration: ["Administration", "مدیریت"],
  "Beskeder, kunder": ["Messages, customers", "پیام‌ها، مشتریان"],
  "og medarbejdere.": ["and staff.", "و کارکنان."],
  "Hver person logger ind med sin egen konto og en kode fra telefonen. Panelet logger dig ud efter {idle} minutter uden brug.":
    [
      "Everyone signs in with their own account and a code from their phone. The panel signs you out after {idle} minutes unused.",
      "هر نفر با حساب خودش و کدی از گوشی وارد می‌شود. پنل پس از {idle} دقیقه بی‌استفاده ماندن شما را خارج می‌کند.",
    ],
  "Bærbar computer på et skrivebord med udsigt over byen.": [
    "A laptop on a desk with a view over the city.",
    "لپ‌تاپی روی میز کار، رو به منظره‌ی شهر.",
  ],
  "Refurbished business IT fra {brand}": ["Refurbished business IT from {brand}", "تجهیزات اداری بازسازی‌شده از {brand}"],
  "Forkert adgangskode. Prøv igen.": ["Wrong password. Try again.", "رمز عبور نادرست است. دوباره امتحان کنید."],
  "Forkert e-mail eller adgangskode. Ét forsøg tilbage, før kontoen lukkes i 15 minutter.": [
    "Wrong email or password. One attempt left before the account is closed for 15 minutes.",
    "ایمیل یا رمز عبور نادرست است. یک بار دیگر می‌توانید امتحان کنید؛ پس از آن حساب ۱۵ دقیقه بسته می‌شود.",
  ],
  "Forkert e-mail eller adgangskode. {n} forsøg tilbage, før kontoen lukkes i 15 minutter.": [
    "Wrong email or password. {n} attempts left before the account is closed for 15 minutes.",
    "ایمیل یا رمز عبور نادرست است. {n} بار دیگر می‌توانید امتحان کنید؛ پس از آن حساب ۱۵ دقیقه بسته می‌شود.",
  ],
  "Forkert e-mail eller adgangskode.": ["Wrong email or password.", "ایمیل یا رمز عبور نادرست است."],
  "For mange forkerte forsøg. Prøv igen om 15 minutter.": [
    "Too many wrong attempts. Try again in 15 minutes.",
    "تلاش‌های نادرست زیاد بود. ۱۵ دقیقه‌ی دیگر دوباره امتحان کنید.",
  ],
  "Login-trinnet er udløbet. Start forfra med din adgangskode.": [
    "The sign-in step has expired. Start again with your password.",
    "مرحله‌ی ورود منقضی شد. از اول با رمز عبورتان شروع کنید.",
  ],
  "De to adgangskoder er ikke ens.": ["The two passwords are not the same.", "دو رمز عبور یکسان نیستند."],
  "Adgangskoden er gemt.": ["The password is saved.", "رمز عبور ذخیره شد."],
  "Hvis adressen hører til en konto, er der sendt et link. Det virker i 30 minutter.": [
    "If the address belongs to an account, a link has been sent. It works for 30 minutes.",
    "اگر این نشانی مال حسابی باشد، پیوندی فرستاده شد. پیوند ۳۰ دقیقه کار می‌کند.",
  ],
  "Der er ingen adgangskode konfigureret, så panelet er lukket. Sæt {name} i {host}, og deploy igen.": [
    "No password is configured, so the panel is closed. Set {name} in {host} and deploy again.",
    "هیچ رمزی تنظیم نشده است، پس پنل بسته است. {name} را در {host} تنظیم کنید و دوباره منتشر کنید.",
  ],
  Adgangskode: ["Password", "رمز عبور"],
  Fortsæt: ["Continue", "ادامه"],
  "Panelet har ingen konti endnu. Log ind med den fælles adgangskode, og opret din egen ejerkonto under Konti.":
    [
      "The panel has no accounts yet. Sign in with the shared password and create your own owner account under Accounts.",
      "پنل هنوز حسابی ندارد. با رمز مشترک وارد شوید و در «حساب‌ها» حساب مالک خودتان را بسازید.",
    ],
  "Glemt adgangskoden?": ["Forgot your password?", "رمز عبور را فراموش کرده‌اید؟"],
  "Skriv din e-mail, så sender vi et link til en ny adgangskode. Koden fra telefonen skal du stadig bruge bagefter.":
    [
      "Type your email and we send a link to a new password. You still need the code from your phone afterwards.",
      "ایمیل‌تان را بنویسید تا پیوندی برای رمز عبور تازه بفرستیم. پس از آن همچنان به کد گوشی نیاز دارید.",
    ],
  "din@adresse.dk": ["your@address.com", "نشانی ایمیل شما"],
  "Send link": ["Send link", "ارسال پیوند"],
  "Bed panelets ejer om at sende dig en ny invitation under Konti.": [
    "Ask the panel's owner to send you a new invitation under Accounts.",
    "از مالک پنل بخواهید در «حساب‌ها» دعوت‌نامه‌ی تازه‌ای برایتان بفرستد.",
  ],
  "Log ind med den fælles adgangskode": ["Sign in with the shared password", "ورود با رمز مشترک"],
  "Fælles adgangskode": ["Shared password", "رمز مشترک"],
  "Kode fra godkendelsesappen": ["Code from the authenticator app", "کد برنامه‌ی احراز هویت"],
  "Har du mistet telefonen, kan panelets ejer nulstille koden under Konti.": [
    "If you have lost your phone, the panel's owner can reset the code under Accounts.",
    "اگر گوشی‌تان را گم کرده‌اید، مالک پنل می‌تواند کد را در «حساب‌ها» بازنشانی کند.",
  ],
  "Åbn en godkendelsesapp på telefonen, for eksempel {apps}.": [
    "Open an authenticator app on your phone, for example {apps}.",
    "یک برنامه‌ی احراز هویت روی گوشی باز کنید، مثلاً {apps}.",
  ],
  "Scan koden, eller skriv nøglen ind i appen.": [
    "Scan the code, or type the key into the app.",
    "کد را اسکن کنید یا کلید را در برنامه وارد کنید.",
  ],
  "Skriv de seks cifre, appen viser.": ["Type the six digits the app shows.", "شش رقمی را که برنامه نشان می‌دهد بنویسید."],
  "Slå koden til og log ind": ["Turn the code on and sign in", "فعال کردن کد و ورود"],
  "Din konto er {email}. Vælg en adgangskode, som kun du kender.": [
    "Your account is {email}. Choose a password only you know.",
    "حساب شما {email} است. رمز عبوری انتخاب کنید که فقط خودتان بدانید.",
  ],
  "Kontoen er {email}. Vælg en adgangskode, som kun du kender.": [
    "The account is {email}. Choose a password only you know.",
    "حساب {email} است. رمز عبوری انتخاب کنید که فقط خودتان بدانید.",
  ],
  "Mindst {n} tegn. En sætning, du kan huske, er stærkere end et kort ord.": [
    "At least {n} characters. A sentence you can remember is stronger than a short word.",
    "دست‌کم {n} نویسه. جمله‌ای که به خاطر بسپارید از یک واژه‌ی کوتاه قوی‌تر است.",
  ],
  "Gentag adgangskoden": ["Repeat the password", "تکرار رمز عبور"],
  "Gem adgangskoden": ["Save the password", "ذخیره‌ی رمز عبور"],
  "Til {site}": ["To {site}", "رفتن به {site}"],
  /* The password field's button */
  "Vis|adgangskode": ["Show", "نمایش"],
  "Skjul|adgangskode": ["Hide", "پنهان کردن"],
  adgangskoden: ["the password", "رمز عبور"],
};

/**
 * A sentence the account functions or the sign-in routes answer with, in the
 * reader's language. The one with a number in it is matched by its shape,
 * so the minimum length can change without the translation falling away.
 */
export function accountSentence(
  t: (key: string, vars?: Record<string, string | number>) => string,
  text: string,
  vars?: Record<string, string | number>,
): string {
  const min = /^Adgangskoden skal have mindst (\d+) tegn\.$/.exec(text);
  if (min) return t("Adgangskoden skal have mindst {n} tegn.", { n: Number(min[1]) });
  return t(text, vars);
}

/** The password field's button, in the reader's language. */
export const passwordWords = (t: (key: string) => string) => ({
  show: t("Vis|adgangskode"),
  hide: t("Skjul|adgangskode"),
  what: t("adgangskoden"),
});
