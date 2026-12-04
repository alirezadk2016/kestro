import { csvCell } from "@/lib/admin-csv";
import { decimalHours } from "@/lib/staff-time";

/*
 * The time clock's spreadsheets: semicolons and decimal commas, because that
 * is what a Danish Excel opens into columns without an import dialog, and
 * what Danish payroll systems read. A number stays a number: the formula
 * guard in csvCell prefixes anything that starts with a minus, which would
 * turn a negative balance into text, so plain numbers are let through
 * unprefixed and everything else goes through csvCell.
 */
export const staffCell = (value: string | number | null) => {
  const text = value == null ? "" : String(value);
  return /^-?\d+(,\d+)?$/.test(text) ? `"${text}"` : csvCell(text);
};

export const staffCsv = (rows: (string | number | null)[][]) =>
  "﻿" + rows.map((row) => row.map(staffCell).join(";")).join("\r\n") + "\r\n";

/** Øre as kroner with a decimal comma: 16500 → "165,00". */
export const kronerCell = (ore: number) => (ore / 100).toFixed(2).replace(".", ",");

/** Decimal hours with a sign: −65 minutes → "-1,08". */
export const signedDecimal = (minutes: number) =>
  minutes < 0 ? `-${decimalHours(-minutes)}` : decimalHours(minutes);
