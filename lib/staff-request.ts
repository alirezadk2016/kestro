import { NextResponse } from "next/server";

import { crossSitePost } from "@/lib/same-site";
import { isStaffDenied } from "@/lib/staff-db";
import { REASON_CODES, type ReasonCode } from "@/lib/staff-time";

/*
 * The time clock's endpoints take JSON from its own screens and nothing else
 * (28 November 2026): a cross-site post is refused before the body is read,
 * a body that is not JSON or is larger than a clock event could be is
 * refused, and an expired or revoked session is a 401 the screen answers by
 * showing the login again. No response is cached.
 */
export async function staffJson(request: Request): Promise<Record<string, unknown> | NextResponse> {
  if (crossSitePost(request)) return reply({ ok: false, reason: "forbidden" }, 403);
  if (!/^application\/json(;|$)/i.test(request.headers.get("content-type") || "")) {
    return reply({ ok: false, reason: "json" }, 415);
  }
  const text = await request.text();
  if (text.length > 4000) return reply({ ok: false, reason: "size" }, 413);
  try {
    const body = JSON.parse(text);
    return body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : reply({ ok: false, reason: "json" }, 400);
  } catch {
    return reply({ ok: false, reason: "json" }, 400);
  }
}

export function reply(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" },
  });
}

/** Signed out, revoked or never signed in: one answer for all three. */
export function denied(error: unknown): NextResponse {
  if (isStaffDenied(error)) return reply({ ok: false, reason: "session" }, 401);
  console.error("time clock", error);
  return reply({ ok: false, reason: "error" }, 500);
}

export const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

/** A reason as the screens send it: { code, text }, or nothing. */
export function stampReason(value: unknown): { code: ReasonCode; text: string | null } | null {
  if (!value || typeof value !== "object") return null;
  const { code, text: words } = value as Record<string, unknown>;
  if (!REASON_CODES.includes(code as ReasonCode)) return null;
  return { code: code as ReasonCode, text: text(words, 200) || null };
}
