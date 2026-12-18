import { NextResponse } from "next/server";

import {
  ADMIN_ROLES,
  createAccount,
  reinvite,
  resetCode,
  updateAccount,
  type AdminRole,
} from "@/lib/admin-accounts";
import { adminOwner, FAILED_MAX_AGE } from "@/lib/admin-auth";
import {
  ACCOUNT_NOTE_COOKIE,
  type AccountNote,
  cookieOptions,
  INVITE_LINK_COOKIE,
  writeAccountNote,
} from "@/lib/admin-cookies";
import { adminForm } from "@/lib/admin-form";
import { accountLink, sendAccountInvite } from "@/lib/admin-mail";
import { seeOther } from "@/lib/redirect";
import { panelLang } from "@/lib/panel-i18n";
import { crossSitePost } from "@/lib/same-site";

export const runtime = "nodejs";

const roleOf = (value: FormDataEntryValue | null): AdminRole | undefined =>
  ADMIN_ROLES.includes(String(value) as AdminRole) ? (String(value) as AdminRole) : undefined;
const uuid = (value: FormDataEntryValue | null) => {
  const text = String(value ?? "");
  return /^[0-9a-f-]{36}$/.test(text) ? text : "";
};

/**
 * The owner's work on accounts (14 December 2026): a new account and its
 * invitation, a role or name changed, an account switched off, an
 * authenticator reset, an invitation sent again. The shared password's
 * session is an owner's too, so it can create the first owner account.
 */
export async function POST(request: Request) {
  const actor = await adminOwner();
  if (!actor) return new NextResponse("forbidden", { status: 403 });
  if (crossSitePost(request)) return new NextResponse("forbidden", { status: 403 });
  const form = await adminForm(request);
  if (!form) return new NextResponse("invalid form", { status: 400 });
  const op = String(form.get("op") ?? "");
  const response = seeOther("/admin/konti#konti");
  let note: AccountNote = { ok: true, text: "" };
  let link: { url: string; name: string } | null = null;

  if (op === "create") {
    const name = String(form.get("name") ?? "");
    const email = String(form.get("email") ?? "");
    const role = actor.shared ? "owner" : (roleOf(form.get("role")) ?? "office");
    const result = await createAccount(actor, { name, email, role });
    if (typeof result === "string") note = { ok: false, text: result };
    else {
      const url = accountLink("invite", result.link);
      /* The first owner invites themselves, so the mail is in the language
         on their screen; an invitation to someone else is in Danish. */
      const lang = actor.shared ? panelLang(String(form.get("lang") ?? "")) : "da";
      const sent = await sendAccountInvite(email.trim(), name.trim(), url, actor.name, lang);
      note = sent
        ? {
            ok: true,
            text: "Invitationen er sendt til {email}. Linket virker i syv dage.",
            vars: { email: email.trim() },
          }
        : {
            ok: true,
            text: "Kontoen er oprettet. Mailen kunne ikke sendes, så linket står herunder i to minutter.",
          };
      if (!sent) link = { url, name: name.trim() };
    }
  } else if (op === "update") {
    const id = uuid(form.get("id"));
    const problem = id
      ? await updateAccount(actor, id, {
          role: roleOf(form.get("role")),
          name: form.has("name") ? String(form.get("name")) : undefined,
          active: form.has("active-present") ? form.get("active") === "on" : undefined,
        })
      : "Kontoen findes ikke.";
    note = problem
      ? { ok: false, text: problem }
      : { ok: true, text: "Kontoen er gemt. Personen logges ud og ind igen." };
  } else if (op === "resetcode") {
    const id = uuid(form.get("id"));
    const problem = id ? await resetCode(actor, id) : "Kontoen findes ikke.";
    note = problem
      ? { ok: false, text: problem }
      : { ok: true, text: "Koden er nulstillet. Personen sætter en ny op ved næste login." };
  } else if (op === "reinvite") {
    const id = uuid(form.get("id"));
    const raw = id ? await reinvite(actor, id) : null;
    const email = String(form.get("email") ?? "");
    const name = String(form.get("name") ?? "");
    if (!raw) note = { ok: false, text: "Personen har allerede valgt sin adgangskode." };
    else {
      const url = accountLink("invite", raw);
      const sent = await sendAccountInvite(email, name, url, actor.name);
      note = {
        ok: true,
        text: sent
          ? "En ny invitation er sendt. Den gamle virker ikke længere."
          : "Mailen kunne ikke sendes, så linket står herunder i to minutter.",
      };
      if (!sent) link = { url, name };
    }
  } else return new NextResponse("unknown operation", { status: 400 });

  response.cookies.set(
    ACCOUNT_NOTE_COOKIE,
    writeAccountNote(note),
    cookieOptions(request, FAILED_MAX_AGE * 3, "/admin"),
  );
  if (link)
    response.cookies.set(
      INVITE_LINK_COOKIE,
      encodeURIComponent(JSON.stringify(link)),
      cookieOptions(request, 120, "/admin"),
    );
  return response;
}
