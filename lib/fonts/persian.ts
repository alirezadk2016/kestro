import localFont from "next/font/local";

/*
 * Persian in the panel's staff section and in the time clock (18 December
 * 2026): Vazirmatn by Saber Rastikerdar, SIL Open Font License 1.1 (the
 * licence is beside the files), version 33.0.3 from the vazirmatn package,
 * in its Farsi Digits cut. That cut draws every digit as a Persian one, so a
 * time, a count, a phone number, a date field and what is typed into a
 * number field all read ۰ to ۹, while the value the page sends stays Latin
 * and the server reads it as before. Plus Jakarta Sans has no Arabic script,
 * and a phone's own fallback differs from one phone to the next.
 *
 * It takes the sans variable, so every element inside that asks for the sans
 * asks for it. Not preloaded: a Danish or English page never downloads it.
 */
export const vazirmatn = localFont({
  src: [
    { path: "./vazirmatn-fd/Vazirmatn-FD-Regular.woff2", weight: "400", style: "normal" },
    { path: "./vazirmatn-fd/Vazirmatn-FD-Medium.woff2", weight: "500", style: "normal" },
    { path: "./vazirmatn-fd/Vazirmatn-FD-SemiBold.woff2", weight: "600", style: "normal" },
    { path: "./vazirmatn-fd/Vazirmatn-FD-Bold.woff2", weight: "700", style: "normal" },
    { path: "./vazirmatn-fd/Vazirmatn-FD-ExtraBold.woff2", weight: "800", style: "normal" },
  ],
  display: "swap",
  variable: "--font-sans",
  preload: false,
});
