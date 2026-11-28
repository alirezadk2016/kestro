import { NextResponse } from "next/server";

import { adminAuthed } from "@/lib/admin-auth";
import { adminForm } from "@/lib/admin-form";
import { crossSitePost } from "@/lib/same-site";
import type { StaffInput } from "@/lib/staff-db";

/*
 * The panel's time-clock forms (28 November 2026): the session first, then
 * the cross-site check, then a form body, as every /api/admin handler does.
 * Returns the form or the refusal to send back.
 */
export async function staffAdminForm(request: Request): Promise<FormData | NextResponse> {
  if (!(await adminAuthed())) return new NextResponse("forbidden", { status: 403 });
  if (crossSitePost(request)) return new NextResponse("forbidden", { status: 403 });
  const form = await adminForm(request);
  if (!form) return new NextResponse("invalid form", { status: 400 });
  return form;
}

export const field = (form: FormData, name: string, max = 200) => {
  const value = form.get(name);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
};

export const uuid = (value: string) => (/^[0-9a-f-]{36}$/.test(value) ? value : null);

/** Hours as typed ("37", "37,5", "37:30") into minutes. */
export function minutesFromHours(value: string): number {
  const colon = value.match(/^(\d{1,2}):([0-5]\d)$/);
  if (colon) return Number(colon[1]) * 60 + Number(colon[2]);
  const decimal = Number(value.replace(",", "."));
  return Number.isFinite(decimal) ? Math.round(decimal * 60) : -1;
}

export function staffInputFrom(form: FormData): StaffInput {
  return {
    name: field(form, "name", 120),
    email: field(form, "email", 200) || null,
    title: field(form, "title", 120) || null,
    country: field(form, "country", 2) === "NO" ? "NO" : "DK",
    weeklyMinutes: minutesFromHours(field(form, "hours", 8)),
    startedOn: field(form, "started", 10),
    endedOn: field(form, "ended", 10) || null,
  };
}

/** Where the new PIN waits for the page that shows it, once, for two minutes. */
export const PIN_COOKIE = "kestro_staff_pin";
