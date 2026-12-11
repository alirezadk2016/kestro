import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, sessionValid } from "@/lib/admin-auth";
import { adminForm, enquiryIdValid } from "@/lib/admin-form";
import { updateEnquiryContact } from "@/lib/db";
import { seeOther } from "@/lib/redirect";
import { crossSitePost } from "@/lib/same-site";

export const runtime = "nodejs";

/**
 * Put a customer's name, company, email or phone right (11 December 2026).
 *
 * The privacy policy promises correction, and a mistyped address meant a
 * reply could never be sent: the panel refused it and offered nothing to
 * change. The correction is logged in the enquiry's history.
 */
export async function POST(request: Request) {
  if (crossSitePost(request)) return new NextResponse("forbidden", { status: 403 });
  if (!sessionValid((await cookies()).get(SESSION_COOKIE)?.value))
    return new NextResponse("forbidden", { status: 403 });

  const form = await adminForm(request);
  if (!form) return new NextResponse("invalid form", { status: 400 });
  const id = form.get("id");
  if (!enquiryIdValid(id)) return new NextResponse("invalid id", { status: 422 });
  const text = (key: string) => {
    const value = form.get(key);
    return typeof value === "string" ? value : "";
  };
  const outcome = await updateEnquiryContact(id, {
    name: text("name"),
    company: text("company"),
    email: text("email"),
    phone: text("phone"),
  });
  const key =
    outcome === "saved"
      ? "rettet"
      : outcome === "unchanged"
        ? "uaendret"
        : outcome === "invalid"
          ? "ugyldig"
          : outcome === "missing"
            ? null
            : "fejl";
  if (!key) return new NextResponse("not found", { status: 404 });
  return seeOther(`/admin/beskeder/${id}?kontakt=${key}#ret-kontakt`);
}
