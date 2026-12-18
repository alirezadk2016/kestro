import { Vazirmatn } from "next/font/google";

/*
 * Persian in the panel is set in Vazirmatn (SIL Open Font License), drawn for
 * Persian screens: Plus Jakarta Sans has no Arabic script, and the system's
 * fallback differs from one phone to the next. It takes the panel's own
 * variable, so every element inside that asks for the sans asks for it. It
 * is not preloaded: a Danish or English page never downloads it. One
 * declaration for the frame and the page, so the browser fetches one face.
 */
export const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  display: "swap",
  variable: "--font-sans",
  preload: false,
});
