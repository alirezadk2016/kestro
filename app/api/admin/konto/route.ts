import { NextResponse } from "next/server";

import {
  changeOwnPassword,
  checkCode,
  restartOwnCode,
  signOutElsewhere,
} from "@/lib/admin-accounts";
import { currentAdmin, FAILED_MAX_AGE } from "@/lib/admin-auth";
import {
  ACCOUNT_NOTE_COOKIE,
  type AccountNote,
  cookieOptions,
  writeAccountNote,
} from "@/lib/admin-cookies";
import { adminForm } from "@/lib/admin-form";
import { seeOther } from "@/lib/redirect";
import { crossSitePost } from "@/lib/same-site";

export const runtime = "nodejs";

/**
 * An account holder's own account (14 December 2026): a new password, the
 * other devices signed out, and a new authenticator. Any role, the reader
 * included; nobody else's account is touched here.
 */
export async function POST(request: Request) {
  const actor = await currentAdmin();
  if (!actor) return new NextResponse("forbidden", { status: 403 });
  if (crossSitePost(request)) return new NextResponse("forbidden", { status: 403 });
  const form = await adminForm(request);
  if (!form) return new NextResponse("invalid form", { status: 400 });
  const op = String(form.get("op") ?? "");
  let note: AccountNote;
  const bad = (text: string): AccountNote => ({ ok: false, text });
  const good = (text: string): AccountNote => ({ ok: true, text });
  if (!actor.id) note = bad("Den fælles adgangskode har ingen konto. Opret din egen her.");
  else if (op === "password") {
    const next = String(form.get("next") ?? "").slice(0, 400);
    if (next !== String(form.get("next2") ?? "").slice(0, 400))
      note = bad("De to nye adgangskoder er ikke ens.");
    else {
      const problem = await changeOwnPassword(actor, String(form.get("current") ?? ""), next);
      note = problem
        ? bad(problem)
        : good("Adgangskoden er skiftet. Dine andre enheder er logget ud.");
    }
  } else if (op === "elsewhere") {
    await signOutElsewhere(actor);
    note = good("Du er logget ud på alle andre enheder.");
  } else if (op === "newcode") {
    if (form.get("confirm") !== "on") return new NextResponse("confirm", { status: 400 });
    await restartOwnCode(actor);
    note = good("Den gamle kode virker ikke længere. Sæt den nye op nedenfor.");
  } else if (op === "confirmcode") {
    const result = await checkCode(actor.id, String(form.get("code") ?? ""));
    note =
      result === "ok"
        ? good("Koden er slået til.")
        : result === "locked"
          ? bad("For mange forkerte koder. Prøv igen om 15 minutter.")
          : bad("Koden passer ikke. Skriv de seks cifre, appen viser lige nu.");
  } else return new NextResponse("unknown operation", { status: 400 });
  const response = seeOther("/admin/konti#min-konto");
  response.cookies.set(
    ACCOUNT_NOTE_COOKIE,
    writeAccountNote(note),
    cookieOptions(request, FAILED_MAX_AGE * 3, "/admin"),
  );
  return response;
}
