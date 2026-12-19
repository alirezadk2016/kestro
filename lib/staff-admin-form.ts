import { NextResponse } from "next/server";

import { adminWriter } from "@/lib/admin-auth";
import { adminForm } from "@/lib/admin-form";
import { crossSitePost } from "@/lib/same-site";
import type { StaffInput } from "@/lib/staff-db";
import { WEEKDAY_KEYS, parseSchedule, type Schedule } from "@/lib/staff-time";
import { asciiDigits } from "@/lib/digits";

/*
 * The panel's time-clock forms (28 November 2026): the session first, then
 * the cross-site check, then a form body, as every /api/admin handler does.
 * Returns the form or the refusal to send back.
 */
export async function staffAdminForm(request: Request): Promise<FormData | NextResponse> {
  if (!(await adminWriter())) return new NextResponse("forbidden", { status: 403 });
  if (crossSitePost(request)) return new NextResponse("forbidden", { status: 403 });
  const form = await adminForm(request);
  if (!form) return new NextResponse("invalid form", { status: 400 });
  return form;
}

export const field = (form: FormData, name: string, max = 200) => {
  const value = form.get(name);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
};

/*
 * A number as a Persian or Arabic keyboard types it (18 December 2026: the
 * staff section can be shown in Persian, and a phone's number pad there
 * gives ۳۷٫۵): its digits as Latin digits, its decimal sign as a comma.
 * Only for fields that hold a number; a note keeps what was typed.
 */
export const latinDigits = (value: string) =>
  asciiDigits(value).replace(/\u066B/g, ",").replace(/\u066C/g, "");
export const numberField = (form: FormData, name: string, max = 200) =>
  latinDigits(field(form, name, max));

export const uuid = (value: string) => (/^[0-9a-f-]{36}$/.test(value) ? value : null);

/** Hours as typed ("37", "37,5", "37:30") into minutes. */
export function minutesFromHours(value: string): number {
  const colon = value.match(/^(\d{1,2}):([0-5]\d)$/);
  if (colon) return Number(colon[1]) * 60 + Number(colon[2]);
  const decimal = Number(value.replace(",", "."));
  return Number.isFinite(decimal) ? Math.round(decimal * 60) : -1;
}

/*
 * A week of working hours from the form: per weekday a checkbox (d1 … d7)
 * and a start, an end and a break in minutes. Returns null for "no fixed
 * hours" and "invalid" when a ticked day does not hold together.
 */
export function scheduleFrom(form: FormData): Schedule | null | "invalid" {
  const raw: Record<string, { start: string; end: string; break: number }> = {};
  for (const key of WEEKDAY_KEYS) {
    if (field(form, `d${key}`, 3) !== "on") continue;
    raw[key] = {
      start: field(form, `d${key}_start`, 5),
      end: field(form, `d${key}_end`, 5),
      break: Number(numberField(form, `d${key}_break`, 3) || "0"),
    };
  }
  if (!Object.keys(raw).length) return null;
  const schedule = parseSchedule(raw);
  return schedule && Object.keys(schedule).length === Object.keys(raw).length
    ? schedule
    : "invalid";
}

export function staffInputFrom(form: FormData): StaffInput {
  return {
    name: field(form, "name", 120),
    email: field(form, "email", 200) || null,
    title: field(form, "title", 120) || null,
    /* Digits as typed on a Persian keyboard are a phone number too: the
       check below and the tap-to-call link know only Latin digits. */
    phone: asciiDigits(field(form, "phone", 20)) || null,
    departmentId: field(form, "department", 36) || null,
    employment: (["fuldtid", "deltid", "timeloen"].includes(field(form, "employment", 10))
      ? field(form, "employment", 10)
      : "fuldtid") as StaffInput["employment"],
    country: field(form, "country", 2) === "NO" ? "NO" : "DK",
    weeklyMinutes: minutesFromHours(numberField(form, "hours", 8)),
    startedOn: field(form, "started", 10),
    endedOn: field(form, "ended", 10) || null,
    hourlyRateOre: oreFromKroner(numberField(form, "rate", 12)),
    emergencyName: field(form, "emergency_name", 120) || null,
    emergencyPhone: asciiDigits(field(form, "emergency_phone", 20)) || null,
  };
}

/** "165", "165,50" or "1.165,50" kroner into øre; empty is no rate, nonsense is -1. */
export function oreFromKroner(value: string): number | null {
  if (!value) return null;
  const clean = value
    .replace(/\s|kr\.?/gi, "")
    .replace(/\.(?=\d{3}(\D|$))/g, "")
    .replace(",", ".");
  const kroner = Number(clean);
  return Number.isFinite(kroner) ? Math.round(kroner * 100) : -1;
}

/** Where the new PIN waits for the page that shows it, once, for two minutes. */
export const PIN_COOKIE = "kestro_staff_pin";
