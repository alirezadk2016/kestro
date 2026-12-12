import { NextResponse } from "next/server";
import { company } from "@/lib/company";
import { isSameSite } from "@/lib/same-site";
import { enquiryAttemptAllowed, noteMailFailure, saveEnquiry } from "@/lib/db";
import { spamSignals } from "@/lib/enquiry-guard";
import { displayName, oneLine } from "@/lib/mail-safe";
import { validateContactPayload } from "@/lib/contact";

/**
 * The contact form's actual destination.
 *
 * The form used to hand the visitor a mailto: link, which asks them to have a
 * mail client configured and then to press send a second time in it. On a work
 * machine with webmail and no default client, the enquiry simply never
 * happens — and it is the enquiry the whole site exists to collect.
 *
 * This posts the message to Resend over their REST API. No SDK: it is one
 * fetch, and a dependency that sends mail is a dependency worth not having.
 *
 * Set CONTACT_WEBHOOK_URL and every enquiry is also posted as JSON to whatever
 * is on the other end — HubSpot, Pipedrive, Make, Zapier, a Google Sheet. That
 * is the CRM step, and it needs no code here because every one of those
 * accepts an inbound JSON hook. It runs alongside the mail and is never
 * allowed to fail the visitor's request: the inbox is the source of truth.
 *
 * The enquiry is written to our own database before any of that is attempted,
 * so it is readable and answerable in /admin whatever the mail provider does.
 * Only when neither the database nor the mail took it does the route answer
 * 503 — and then the form tells the visitor plainly and hands them the
 * finished message to copy or send themselves. It does not redirect the
 * browser and it never pretends the message arrived.
 */

const RESEND_ENDPOINT = process.env.RESEND_ENDPOINT ?? "https://api.resend.com/emails";

/* Comfortably above the shared field limits, far below anything worth abusing. */
const MAX_BODY_BYTES = 64 * 1024;

/*
 * Rate limiting, such as it is.
 *
 * This is a per-instance map, and serverless gives no guarantee that two
 * requests reach the same instance, so it stops a naive flood rather than a
 * determined one. The honeypot below does more work. If the form ever starts
 * attracting real abuse, this is the line to replace with a shared store.
 */
const RATE_LIMIT = { max: 5, windowMs: 10 * 60 * 1000 };
const seen = new Map<string, number[]>();

/*
 * Whose address to count against.
 *
 * Not the left-most x-forwarded-for. That is the value the *client* sent, and
 * anything upstream only appends to it — so a caller who rotates the header
 * gets a fresh bucket on every request and the limit stops existing. Measured:
 * five requests from one spoofed address hit 429, and eight requests with the
 * header rotated all returned 200.
 *
 * Vercel sets x-vercel-forwarded-for itself and overwrites whatever arrived,
 * so it is the trustworthy one here. Failing that, the right hop is the
 * right-most entry — the one our own proxy appended — never the left-most.
 */
function clientKey(request: Request): string {
  const vercel = request.headers.get("x-vercel-forwarded-for")?.trim();
  if (vercel) return vercel;

  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real;

  const chain = request.headers.get("x-forwarded-for");
  if (chain) {
    const hops = chain
      .split(",")
      .map((h) => h.trim())
      .filter(Boolean);
    if (hops.length) return hops[hops.length - 1];
  }
  return "unknown";
}

function tooManyFrom(ip: string): boolean {
  const now = Date.now();
  const recent = (seen.get(ip) ?? []).filter((at) => now - at < RATE_LIMIT.windowMs);
  recent.push(now);
  seen.set(ip, recent);

  /* Keep the map from growing without bound on a long-lived instance. */
  if (seen.size > 500) {
    seen.forEach((times, key) => {
      if (times.every((at) => now - at >= RATE_LIMIT.windowMs)) seen.delete(key);
    });
  }

  return recent.length > RATE_LIMIT.max;
}

export async function POST(request: Request) {
  if (!isSameSite(request)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  /* Our own form always sends JSON. Anything else is a cross-site form post
     dressed up as one — see isSameSite in lib/same-site.ts. */
  if (!(request.headers.get("content-type") ?? "").toLowerCase().includes("application/json")) {
    return NextResponse.json({ ok: false, error: "bad_request" }, { status: 415 });
  }

  if (tooManyFrom(clientKey(request))) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  }

  /*
   * Read the body with a ceiling on it.
   *
   * Nothing bounded the request before: an 8 MB body was read, parsed and
   * answered 200, and the fields were only truncated afterwards — so the
   * memory had already been spent. Every field this route keeps is bounded by
   * lib/contact.ts and the largest is 5000 characters, so 64 KB is far more than
   * an honest submission needs and far less than a cheap way to make the
   * function work.
   */
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) {
    return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });
  }

  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });
  }

  /*
   * `null`, `[]` and `"string"` are all valid JSON, so parsing succeeding says
   * nothing about the shape. Reading .website off a parsed `null` threw, and
   * the request came back 500 — a 500 anyone could produce with four
   * characters, and one Google reads as the host being unwell.
   */
  let payload: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return NextResponse.json({ ok: false, error: "bad_request" }, { status: 400 });
    }
    payload = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "bad_request" }, { status: 400 });
  }

  /* A field no person sees and no person fills in. Bots fill in everything. */
  if (typeof payload.website === "string" && payload.website.trim()) {
    return NextResponse.json({ ok: true, configured: true });
  }

  const validated = validateContactPayload(payload);
  if (!validated.ok)
    return NextResponse.json(
      { ok: false, error: "invalid", fields: validated.fields },
      { status: 422 },
    );
  const { name, company: organisation, email, phone, message, page, kind } = validated.value;

  /*
   * The limit every instance shares (12 December 2026). The map above only
   * counts what reaches one instance, so a program spread over several, or
   * simply retrying, walked past it. This one is counted in the database:
   * five tries in ten minutes and twenty a day from one address, five a day
   * for one email. The visitor over it is told, and the form hands them
   * their message to send from their own mail.
   */
  if (!(await enquiryAttemptAllowed(clientKey(request), email))) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  }

  /* Looks sent by a program (lib/enquiry-guard.ts): kept in the archive,
     mailed to nobody, answered like any other. */
  const suspicion = spamSignals({
    name,
    company: organisation,
    message,
    elapsed: payload.elapsed,
  });
  const subject =
    (suspicion.length ? "Mulig spam: " : "") +
    (validated.value.subject || "Henvendelse via kestro.dk");

  const lines = [
    `Navn: ${name}`,
    organisation ? `Virksomhed: ${organisation}` : null,
    `Email: ${email}`,
    phone ? `Telefon: ${phone}` : null,
    page ? `Side: ${page}` : null,
    "",
    message,
  ].filter((line): line is string => line !== null);

  /*
   * Store it first, then try to mail it.
   *
   * This used to be the other way round, and worse: the route returned 503
   * before reading the body at all if RESEND_API_KEY or CONTACT_FROM was
   * missing, and returned 502 without storing anything if the send failed. So
   * on a deployment where the mail provider was not configured — or was having
   * an afternoon — a visitor wrote a message, was told it could not be sent,
   * and nothing anywhere kept a copy. There was nowhere to keep one at the
   * time. There is now.
   *
   * The order follows from which of the two can lose the enquiry. A write to
   * our own database either succeeds or reports that it did not; a mail
   * provider can accept a request and drop the message later. Whichever
   * happens to the mail, the message is already somewhere a person can read
   * and answer it.
   */
  const id = crypto.randomUUID();
  const stored = await saveEnquiry(
    {
      id,
      name,
      company: organisation || null,
      email,
      phone: phone || null,
      subject: subject || null,
      message,
      page: page || null,
      source: kind,
    },
    suspicion,
  );

  /* Held in the archive: no mail, no CRM, and the same answer a person gets. */
  if (stored && suspicion.length) {
    return NextResponse.json({ ok: true, configured: true });
  }

  const apiKey = process.env.RESEND_API_KEY;
  /*
   * Resend's own test sender when nothing else is configured.
   *
   * It is not a secret and it is the same string for everybody, so making it
   * an environment variable only meant one more thing to get right before any
   * mail could be sent at all. Note that Resend will only deliver from this
   * address to the address the Resend account was opened with, so CONTACT_TO
   * has to be that address until a real domain is verified — and when it is
   * not, the refusal is now written onto the enquiry rather than swallowed.
   */
  const from = process.env.CONTACT_FROM || "Kestro <onboarding@resend.dev>";
  let mailed = false;
  let mailError: string | null = null;

  if (apiKey) {
    try {
      const response = await fetch(RESEND_ENDPOINT, {
        method: "POST",
        headers: {
          authorization: `Bearer ${apiKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [process.env.CONTACT_TO ?? company.email],
          /* So hitting reply in the inbox answers the customer, not ourselves. */
          reply_to: oneLine(`${displayName(name)} <${email}>`),
          subject: oneLine(organisation ? `${subject} — ${organisation}` : `${subject} — ${name}`),
          text: lines.join("\n"),
        }),
        signal: AbortSignal.timeout(10000),
      });
      mailed = response.ok;
      if (!response.ok) {
        /*
         * The provider's own reason, kept.
         *
         * "Resend returned 403" is not something anybody can act on. "You can
         * only send testing emails to your own email address" is — it names
         * the exact thing to change. It is scrubbed of anything key-shaped
         * before it is stored, and it is only ever shown behind the panel's
         * password.
         */
        const detail = await response.text().catch(() => "");
        let reason = `HTTP ${response.status}`;
        try {
          const parsed = JSON.parse(detail) as { message?: unknown };
          if (typeof parsed.message === "string") reason = parsed.message;
        } catch {
          if (detail) reason = detail.slice(0, 300);
        }
        mailError = reason;
        console.error(`Contact form: Resend returned ${response.status}`);
      }
    } catch {
      mailError = "Kunne ikke få forbindelse til mailudbyderen.";
      console.error("Contact form: Resend request failed");
    }
  } else {
    mailError = "RESEND_API_KEY er ikke sat på denne deployment.";
  }

  /* Attached to the message it belongs to, so the panel can say of this
     enquiry that no mail copy left the building, and why. */
  if (stored && !mailed && mailError) await noteMailFailure(id, mailError);

  /*
   * Nothing kept it. Only now is this a failure the visitor has to be told
   * about, and the form falls back to handing them the finished message so
   * their work is not lost.
   */
  if (!stored && !mailed) {
    return NextResponse.json({ ok: false, configured: false }, { status: 503 });
  }

  await forwardToCrm({ name, organisation, email, phone, message, subject, page });

  /* `mailed` so the panel's own copy is not silently the only one: a message
     that reached the archive but not the inbox is worth knowing about. */
  return NextResponse.json({ ok: true, configured: true, mailed });
}

/**
 * The enquiry, also as JSON, for whatever holds the pipeline.
 *
 * Awaited rather than left dangling: a serverless function can be frozen the
 * moment it responds, and a fetch still in flight then never completes. A
 * failure here is logged and swallowed — the mail has already gone, and a CRM
 * being down is not a reason to tell a customer their message did not send.
 */
async function forwardToCrm(enquiry: Record<string, string>) {
  const url = process.env.CONTACT_WEBHOOK_URL;
  if (!url) return;

  try {
    const hook = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(process.env.CONTACT_WEBHOOK_TOKEN
          ? { authorization: `Bearer ${process.env.CONTACT_WEBHOOK_TOKEN}` }
          : {}),
      },
      body: JSON.stringify({
        ...enquiry,
        source: "kestro.dk",
        receivedAt: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (!hook.ok) console.error(`Contact form: webhook returned ${hook.status}`);
  } catch (error) {
    console.error("Contact form: webhook failed", error instanceof Error ? error.message : error);
  }
}
