/*
 * Digits as a Persian or Arabic keyboard types them (19 December 2026: the
 * panel and the clock speak Persian, and a Persian keyboard writes ۱۲۵ for
 * 125). JavaScript's \d and Postgres's [0-9] know only the Latin digits,
 * so an employee number, a PIN or a code typed in Persian read as no number
 * at all and the sign-in refused it. Every place that reads digits from
 * what was typed reads them through this first. No imports, so the
 * verification loads it as it is.
 */
export const asciiDigits = (value: string) =>
  value
    .replace(/[\u06F0-\u06F9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));

