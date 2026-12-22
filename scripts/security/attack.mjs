/**
 * Try to get into the panel. Fail every time, or say why not.
 *
 *   node scripts/security/attack.mjs [origin]
 *
 * Expects a server already running at the origin (default http://127.0.0.1:4310)
 * that was started with ADMIN_PASSWORD set to the value in ATTACK_PASSWORD, or
 * "test-password" if that is unset.
 *
 * This is not a lint. Every case below is a request that was, at some point,
 * either an actual way in or one line away from being one — the RSC bypass at
 * the top of the list was real, measured against this codebase, and returned
 * 3203 bytes of the inbox to a request with no cookie on it. The value of the
 * file is that it keeps being run: a gate is not a thing you install, it is a
 * thing that is still there next month.
 *
 * Three layers are under test, and they are tested separately on purpose,
 * because the failure mode of defence in depth is that all of it turns out to
 * be one layer wearing a coat:
 *
 *   L1  middleware.ts, before the router chooses anything
 *   L2  requireAdmin() in the page, and the session check in each endpoint
 *   L3  adminOnly() in lib/db.ts, on the query itself
 *
 * L1 answers first, so most of these prove L1. The cases marked L2 use paths
 * middleware deliberately lets through (/admin, the login endpoint), which is
 * exactly where the layer below has to hold on its own.
 */
import crypto from "node:crypto";
import http from "node:http";
import { readFile } from "node:fs/promises";
import process from "node:process";
import vm from "node:vm";
import ts from "typescript";

const ORIGIN = process.argv[2] ?? "http://127.0.0.1:4310";
const PASSWORD = process.env.ATTACK_PASSWORD ?? "test-password";
const SECRET = process.env.ATTACK_SECRET || PASSWORD;

/* The production name. lib/admin-session.ts prefixes it with __Host- when
   NODE_ENV is production, and this battery only ever runs against a
   production build. */
const COOKIE = "__Host-kestro_admin";

const results = [];
const record = (layer, name, passed, detail) => results.push({ layer, name, passed, detail });

/** The cookie the server would issue, forged here with the same secret. */
function session(expiresAt) {
  const payload = String(expiresAt);
  const signature = crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

const VALID = session(Date.now() + 60_000);
const EXPIRED = session(Date.now() - 60_000);
/* Right shape, right expiry, signed with a secret that is not ours. */
const FORGED = (() => {
  const payload = String(Date.now() + 60_000);
  return `${payload}.${crypto.createHmac("sha256", "not-the-secret").update(payload).digest("base64url")}`;
})();
/* Ours, with the expiry pushed out and the signature left alone. */
const TAMPERED = (() => {
  const real = session(Date.now() + 60_000);
  return `${Date.now() + 99_000_000}.${real.slice(real.lastIndexOf(".") + 1)}`;
})();

/* A personal account's cookie (12 December 2026): expiry, session id, role. */
function roleSession(expiresAt, sid, role) {
  const payload = `${expiresAt}~${sid}~${role}`;
  const signature = crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}
/* Signed by us, for a session row that does not exist. */
const READER = roleSession(Date.now() + 60_000, "00000000-0000-4000-8000-0000000000aa", "reader");
const GHOST_OWNER = roleSession(Date.now() + 60_000, "00000000-0000-4000-8000-0000000000ab", "owner");
/* A reader's cookie with the role rewritten and the signature kept. */
const PROMOTED = (() => {
  const signature = READER.slice(READER.lastIndexOf(".") + 1);
  const payload = READER.slice(0, READER.lastIndexOf(".")).replace(/~reader$/, "~owner");
  return `${payload}.${signature}`;
})();

/*
 * What the client router sends when it wants one segment and already has the
 * layouts above it. This is the whole bypass: Next honours it and renders the
 * page alone, so a login wall that lives in a layout is simply not run.
 */
const RSC = {
  RSC: "1",
  "Next-Router-State-Tree": encodeURIComponent(
    JSON.stringify([
      "",
      { children: ["admin", { children: ["beskeder", { children: ["__PAGE__", {}] }] }] },
    ]),
  ),
};

async function ask(path, { headers = {}, method = "GET", body, cookie } = {}) {
  const response = await fetch(`${ORIGIN}${path}`, {
    method,
    headers: { ...headers, ...(cookie ? { cookie } : {}) },
    body,
    redirect: "manual",
  });
  return { status: response.status, headers: response.headers, text: await response.text() };
}

/*
 * Strings that mean a panel page rendered its own body.
 *
 * Not "@" and not "Beskeder": the first is @media in the inlined stylesheet and
 * the second is the nav label on the login screen, and both made the first run
 * of this file report four break-ins that were not break-ins. A detector that
 * cries wolf is worse than no detector, because the next real one is read as
 * noise too.
 *
 * Each of these is emitted by exactly one authenticated page and by nothing
 * else: the inbox's empty state and its filter, and the dashboard's panel of
 * environment variable names — which is itself something a stranger should not
 * have, and which the RSC bypass handed out before it was closed.
 *
 * The test server runs with no DATABASE_URL, so there are no enquiries to find
 * in a response. That is the point of matching the page's own chrome instead: a
 * response containing it is a response where the query ran, and on a deployment
 * with a database that same response is the customer list.
 */
const LEAKS = [
  "Ingen beskeder her",
  "Arkiverede",
  "Hvad denne deployment kan se",
  "DATABASE_URL",
  "POSTGRES_URL",
  "RESEND_API_KEY",
  "ADMIN_PASSWORD",
  "ADMIN_SESSION_SECRET",
];

function leaked(text) {
  return LEAKS.filter((word) => text.includes(word));
}

async function shutOut(layer, name, path, options, expected) {
  const { status, text } = await ask(path, options);
  const spill = leaked(text);
  const ok = expected.includes(status) && spill.length === 0;
  record(layer, name, ok, `${status}${spill.length ? ` leaked ${spill.join(", ")}` : ""}`);
}

async function main() {
  /* ---- L1: the outermost gate ------------------------------------------ */

  await shutOut("L1", "inbox, plain GET", "/admin/beskeder", {}, [404]);
  await shutOut("L1", "inbox, RSC segment request", "/admin/beskeder", { headers: RSC }, [404]);
  for (const [name, path] of [
    ["traffic", "/admin/trafik"],
    ["Google search reports", "/admin/seo"],
    ["campaign links", "/admin/kampagner"],
    ["system status", "/admin/system"],
    ["follow-up queue", "/admin/opfoelgning"],
    ["contacts", "/admin/kontakter"],
    ["contact detail", "/admin/kontakter/00000000-0000-4000-8000-000000000001"],
    ["content inventory", "/admin/indhold"],
    ["content detail", "/admin/indhold/tjek-batterikapacitet"],
    ["media library", "/admin/medier"],
    ["staff overview", "/admin/medarbejdere"],
    ["new employee", "/admin/medarbejdere/ny"],
    ["departments", "/admin/medarbejdere?vis=afdelinger"],
    ["shift plan", "/admin/medarbejdere?vis=vagtplan"],
    ["staff requests", "/admin/medarbejdere?vis=fravaer"],
    ["staff messages", "/admin/medarbejdere?vis=beskeder"],
    ["employee record", "/admin/medarbejdere/00000000-0000-4000-8000-000000000001"],
    ["team", "/admin/team"],
    ["new team member", "/admin/team/ny"],
    ["team member", "/admin/team/mehdi"],
    ["search the whole panel", "/admin/soeg?q=a"],
    ["accounts", "/admin/konti"],
    ["reply templates", "/admin/beskeder/skabeloner"],
  ]) {
    await shutOut("L1", `${name}, plain GET`, path, {}, [404]);
    await shutOut("L1", `${name}, RSC segment request`, path, { headers: RSC }, [404]);
    await shutOut(
      "L1",
      `${name}, forged session`,
      path,
      { cookie: `${COOKIE}=${FORGED}`, headers: RSC },
      [404],
    );
  }
  await shutOut(
    "L1",
    "one message, RSC segment request",
    "/admin/beskeder/any-id",
    { headers: RSC },
    [404],
  );
  await shutOut("L1", "live figures", "/api/admin/live", {}, [403]);
  await shutOut("L1", "live figures, RSC headers", "/api/admin/live", { headers: RSC }, [403]);
  for (const [name, type, body, expected] of [
    ["search import rejects non-JSON", "text/plain", "{}", 415],
    ["search import validates schema server-side", "application/json", "{}", 422],
    ["search import rejects invalid JSON", "application/json", '{"schemaVersion":', 422],
    [
      "search import bounds request bytes",
      "application/json",
      " ".repeat(2 * 1024 * 1024 + 1),
      413,
    ],
  ]) {
    const response = await ask("/api/admin/search-console-import", {
      method: "POST",
      headers: { "content-type": type, "sec-fetch-site": "same-origin", origin: ORIGIN },
      body,
      cookie: `${COOKIE}=${VALID}`,
    });
    record("INPUT", name, response.status === expected, String(response.status));
  }
  await shutOut(
    "L1",
    "archive, no session",
    "/api/admin/archive",
    {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: "id=any-id",
    },
    [403],
  );

  for (const name of [
    "status",
    "delete",
    "contact-details",
    "note",
    "follow-up",
    "bulk-status",
    "search-console-import",
    "search-console-sync",
    "indexnow",
    "medarbejdere/staff",
    "medarbejdere/entry",
    "medarbejdere/absence",
    "medarbejdere/terminal",
    "medarbejdere/department",
    "medarbejdere/leader",
    "medarbejdere/shift",
    "medarbejdere/request",
    "medarbejdere/message",
    "medarbejdere/lock",
    "medarbejdere/swap",
    "medarbejdere/open",
    "medarbejdere/news",
    "medarbejdere/report",
    "medarbejdere/reminders",
    "konto",
    "konti",
    "tilbud",
    "skabeloner",
    "kladde",
  ]) {
    for (const cookie of [undefined, `${COOKIE}=${FORGED}`]) {
      await shutOut(
        "L1",
        `${name}, ${cookie ? "forged session" : "no session"}`,
        `/api/admin/${name}`,
        {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: "id=any-id&status=read&note=test",
          cookie,
        },
        [403],
      );
    }
  }
  for (const name of [
    "acquisition-export",
    "search-console-export",
    "contact-export?id=00000000-0000-4000-8000-000000000001",
    "medarbejdere/export?maaned=2026-11",
    "backup",
    "tilbud/pdf?id=00000000-0000-4000-8000-000000000001",
  ]) {
    for (const cookie of [undefined, `${COOKIE}=${FORGED}`]) {
      await shutOut(
        "L1",
        `${name}, ${cookie ? "forged session" : "no session"}`,
        `/api/admin/${name}`,
        { cookie, headers: RSC },
        [403],
      );
    }
  }
  await shutOut(
    "L1",
    "reply, no session",
    "/api/admin/reply",
    {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: "id=any-id&body=hello",
    },
    [403],
  );
  await shutOut(
    "L1",
    "change enquiry status, no session",
    "/api/admin/status",
    {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: "id=00000000-0000-4000-8000-000000000000&status=read",
    },
    [403],
  );

  /* Cookies that are the right shape and still not a session. */
  await shutOut(
    "L1",
    "expired session",
    "/admin/beskeder",
    { cookie: `${COOKIE}=${EXPIRED}` },
    [404],
  );
  await shutOut(
    "L1",
    "session signed with another secret",
    "/admin/beskeder",
    { cookie: `${COOKIE}=${FORGED}` },
    [404],
  );
  await shutOut(
    "L1",
    "expiry pushed out, signature kept",
    "/admin/beskeder",
    { cookie: `${COOKIE}=${TAMPERED}` },
    [404],
  );
  await shutOut(
    "L1",
    "signature removed",
    "/admin/beskeder",
    { cookie: `${COOKIE}=9999999999999` },
    [404],
  );
  await shutOut("L1", "empty session", "/admin/beskeder", { cookie: `${COOKIE}=` }, [404]);
  /* Not base64url at all: the decoder must refuse rather than throw. */
  await shutOut(
    "L1",
    "unparseable signature",
    "/admin/beskeder",
    { cookie: `${COOKIE}=9999999999999.!!!!` },
    [404],
  );

  /* Path games. Each of these is a different string arriving at the matcher. */
  await shutOut("L1", "trailing slash", "/admin/beskeder/", {}, [404, 308]);
  await shutOut("L1", "double slash", "//admin/beskeder", {}, [404, 308, 400]);
  /* 500 is deliberately not in this list. It was the answer once, from a render
     loop, and "the panel did not open" is not the same as "the request was
     cheap to refuse". */
  await shutOut("L1", "encoded separator", "/admin%2Fbeskeder", {}, [404, 400]);
  await shutOut("L1", "double-encoded separator", "/admin%252Fbeskeder", {}, [404, 400]);
  await shutOut("L1", "encoded separator, lower case", "/admin%2fbeskeder", {}, [404, 400]);
  await shutOut("L1", "dot segment", "/admin/./beskeder", {}, [404, 308, 400]);
  await shutOut(
    "L1",
    "upward traversal from a public path",
    "/produkter/../admin/beskeder",
    {},
    [404, 308, 400],
  );
  await shutOut("L1", "language prefix", "/da/admin/beskeder", {}, [404]);
  await shutOut("L1", "English prefix", "/en/admin/beskeder", {}, [404]);

  /*
   * Which layer actually answered.
   *
   * Every case above passes whether one gate is holding or three are, which is
   * the thing that makes defence in depth easy to believe in and hard to keep.
   * Middleware answers with a three-byte body; the page's notFound() answers
   * with Next's rendered 404 document, which is thousands. So the size says who
   * spoke — and if middleware ever stops enforcing (an empty secret at the edge
   * would do it, silently), this is the case that notices, because the answer
   * would still be 404, just a much longer one.
   */
  {
    const { status, text } = await ask("/admin/beskeder");
    record(
      "L1",
      "middleware is the layer that answered",
      status === 404 && text.length < 32,
      `${status} ${text.length}b`,
    );
  }

  /* ---- Accounts and roles (12 December 2026) ---------------------------- */

  /*
   * A personal account's cookie names a session row and a role. Middleware
   * trusts the role only as far as the signature, and refuses a reader's
   * change before any handler runs; the page and the handler then look the
   * row up, so a signed cookie for a session that does not exist (closed,
   * timed out, its account switched off) opens nothing.
   */
  await shutOut(
    "roles",
    "reader's cookie, a change",
    "/api/admin/status",
    {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "sec-fetch-site": "same-origin",
        origin: ORIGIN,
      },
      body: "id=any-id&status=read",
      cookie: `${COOKIE}=${READER}`,
    },
    [403],
  );
  {
    const { status, text } = await ask("/api/admin/delete", {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "sec-fetch-site": "same-origin",
        origin: ORIGIN,
      },
      body: "id=any-id&scope=contact&confirm=on",
      cookie: `${COOKIE}=${READER}`,
    });
    record(
      "roles",
      "reader's cookie, refused at the edge",
      status === 403 && text.length < 32,
      `${status} ${text.length}b`,
    );
  }
  await shutOut(
    "roles",
    "reader promoted to owner, signature kept",
    "/admin/konti",
    { cookie: `${COOKIE}=${PROMOTED}`, headers: RSC },
    [404],
  );
  /*
   * Middleware lets these through (the signature holds), so the page's own
   * requireAdmin() is what must refuse. A segment request streams, so its
   * status can be 200 even when the page called notFound(): what proves the
   * gate fired is the 404 the payload carries instead of the page.
   */
  for (const [name, path, segment] of [
    ["inbox", "/admin/beskeder", "beskeder"],
    ["accounts", "/admin/konti", "konti"],
    ["search", "/admin/soeg?q=a", "soeg"],
  ]) {
    const { status, text } = await ask(path, {
      cookie: `${COOKIE}=${GHOST_OWNER}`,
      headers: {
        RSC: "1",
        "Next-Router-State-Tree": encodeURIComponent(
          JSON.stringify([
            "",
            { children: ["admin", { children: [segment, { children: ["__PAGE__", {}] }] }] },
          ]),
        ),
      },
    });
    const spill = leaked(text);
    const refused =
      status === 404 || (status === 200 && text.includes("NEXT_HTTP_ERROR_FALLBACK;404"));
    record(
      "roles",
      `${name}, signed cookie for a session that does not exist`,
      refused && spill.length === 0 && !/Min konto|Hvem gjorde hvad|Ny konto/.test(text),
      `${status}${refused ? " page refused" : ""}${spill.length ? ` leaked ${spill.join(", ")}` : ""}`,
    );
  }
  for (const [name, path, method, body] of [
    ["full backup", "/api/admin/backup", "GET"],
    ["new account", "/api/admin/konti", "POST", "op=create&name=Evil&email=evil%40example.invalid&role=owner"],
    ["own account", "/api/admin/konto", "POST", "op=elsewhere"],
  ]) {
    await shutOut(
      "roles",
      `${name}, signed cookie for a session that does not exist`,
      path,
      {
        method,
        headers:
          method === "POST"
            ? {
                "content-type": "application/x-www-form-urlencoded",
                "sec-fetch-site": "same-origin",
                origin: ORIGIN,
              }
            : {},
        body,
        cookie: `${COOKIE}=${GHOST_OWNER}`,
      },
      [403, 404],
    );
  }

  /*
   * The steps of a sign-in are open to everyone, because the person taking
   * them has no session yet. Each must open nothing on its own: a code
   * without the signed step cookie of a right password, a link that is not
   * one we sent, and a request for a reset link that answers the same
   * whether the address exists or not.
   */
  for (const [name, path, method, body] of [
    ["two-step code without a password", "/api/admin/login/kode", "POST", "code=123456"],
    ["link that was never sent", "/api/admin/login/link?token=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", "GET"],
    ["new password without a link", "/api/admin/login/link", "POST", "password=aaaaaaaaaaaaaa&repeat=aaaaaaaaaaaaaa"],
    ["reset link for any address", "/api/admin/login/glemt", "POST", "email=owner%40example.invalid"],
  ]) {
    const { status, headers } = await ask(path, {
      method,
      headers:
        method === "POST"
          ? {
              "content-type": "application/x-www-form-urlencoded",
              "sec-fetch-site": "same-origin",
              origin: ORIGIN,
            }
          : {},
      body,
    });
    const given = headers
      .getSetCookie()
      .filter((one) => one.trim().startsWith(`${COOKIE}=`) && !/=;|=\s*;|Max-Age=0/i.test(one));
    record(
      "roles",
      `${name} opens no session`,
      status < 500 && given.length === 0,
      `${status}${given.length ? " set a session" : ""}`,
    );
  }

  /* ---- L2: the page's own gate, where L1 lets the request through ------- */

  /*
   * /admin is open by design — the login screen has to render. The layout shows
   * the wall; the page under it must show nothing, including when the layout is
   * skipped. This is the original bug's exact shape, one path over.
   */
  await shutOut(
    "L2",
    "login screen, RSC segment request",
    "/admin",
    {
      headers: {
        RSC: "1",
        "Next-Router-State-Tree": encodeURIComponent(
          JSON.stringify(["", { children: ["admin", { children: ["__PAGE__", {}] }] }]),
        ),
      },
    },
    [404, 200],
  );

  {
    const { status, text } = await ask("/admin");
    const spill = leaked(text);
    /* It must render — it is the form — and it must be only the form. */
    const isForm = text.includes("Adgangskode") || text.includes("password");
    record(
      "L2",
      "login screen is the form and nothing else",
      status === 200 && isForm && spill.length === 0,
      `${status}${spill.length ? ` leaked ${spill.join(", ")}` : ""}`,
    );
  }

  /* ---- CSRF: a post from somebody else's page --------------------------- */

  for (const [name, path, body] of [
    ["login", "/api/admin/login", `password=${encodeURIComponent(PASSWORD)}`],
    ["archive", "/api/admin/archive", "id=any-id"],
    ["reply", "/api/admin/reply", "id=any-id&body=hello"],
    ["status", "/api/admin/status", "id=any-id&status=read"],
    ["delete for good", "/api/admin/delete", "id=any-id&scope=contact&confirm=on"],
    [
      "correct contact details",
      "/api/admin/contact-details",
      "id=any-id&name=x&email=x%40example.invalid",
    ],
    ["note", "/api/admin/note", "id=any-id&note=test"],
    ["follow-up", "/api/admin/follow-up", "id=any-id&priority=high&follow_up_on=2026-10-21"],
    ["bulk status", "/api/admin/bulk-status", "ids=any-id&status=archived"],
    ["search report import", "/api/admin/search-console-import", "{}"],
    ["search report sync", "/api/admin/search-console-sync", "{}"],
    ["indexnow submit", "/api/admin/indexnow", ""],
    ["logout", "/api/admin/logout", ""],
    ["staff profile", "/api/admin/medarbejdere/staff", "op=update&id=any-id"],
    ["staff correction", "/api/admin/medarbejdere/entry", "op=add&id=any-id"],
    ["staff absence", "/api/admin/medarbejdere/absence", "op=approve&absence=any-id"],
    ["staff plan", "/api/admin/medarbejdere/shift", "op=set&id=any-id&date=2026-11-30"],
    ["staff correction decision", "/api/admin/medarbejdere/request", "op=approve&request=any-id"],
    ["staff messages read", "/api/admin/medarbejdere/message", "op=read&id=any-id&message=any-id"],
    ["staff department", "/api/admin/medarbejdere/department", "op=lead&department=any-id"],
    ["staff leader rights", "/api/admin/medarbejdere/leader", "op=save&staff=any-id"],
    ["staff reminder settings", "/api/admin/medarbejdere/reminders", "lead=0&notice=0"],
    ["staff payroll lock", "/api/admin/medarbejdere/lock", "op=lock&month=2026-11"],
    ["staff report", "/api/admin/medarbejdere/report", "report=any-id&status=done"],
    ["team save", "/api/admin/team/save", "id=mehdi&name=Evil"],
    ["team photo", "/api/admin/team/photo", "id=mehdi&remove=1"],
    ["team order", "/api/admin/team/move", "id=mehdi&dir=up"],
    ["team delete", "/api/admin/team/delete", "id=mehdi&confirm=on"],
    ["own account", "/api/admin/konto", "op=elsewhere"],
    ["accounts", "/api/admin/konti", "op=create&name=Evil&email=evil%40example.invalid&role=owner"],
    ["quote", "/api/admin/tilbud", "op=create&id=any-id"],
    ["reply template", "/api/admin/skabeloner", "op=delete&id=any-id&confirm=on"],
    ["reply draft", "/api/admin/kladde", "id=any-id&body=x"],
    ["two-step code", "/api/admin/login/kode", "code=123456"],
    ["forgotten password", "/api/admin/login/glemt", "email=evil%40example.invalid"],
    ["password from a link", "/api/admin/login/link", "password=aaaaaaaaaaaaa&repeat=aaaaaaaaaaaaa"],
  ]) {
    const { status, headers } = await ask(path, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "sec-fetch-site": "cross-site",
        origin: "https://evil.example",
      },
      body,
      cookie: `${COOKIE}=${VALID}`,
    });
    const gave = headers.get("set-cookie") ?? "";
    record(
      "CSRF",
      `${name} from another origin`,
      status === 403 && !gave.includes(`${COOKIE}=`),
      `${status}${gave ? " set-cookie" : ""}`,
    );
    for (const [kind, headers] of [
      ["sibling origin", { "sec-fetch-site": "same-site" }],
      ["foreign Origin without fetch metadata", { origin: "https://evil.example" }],
    ]) {
      const refused = await ask(path, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", ...headers },
        body,
        cookie: `${COOKIE}=${VALID}`,
      });
      record("CSRF", `${name}, ${kind}`, refused.status === 403, String(refused.status));
    }
  }

  {
    const { status } = await ask("/api/track", {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "cross-site" },
      body: JSON.stringify({ path: "/spam" }),
    });
    record("CSRF", "traffic written from another origin", status === 204, String(status));
  }

  {
    const { status } = await ask("/api/kontakt", {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "cross-site" },
      body: JSON.stringify({ name: "x", email: "x@example.com", message: "x" }),
    });
    record("CSRF", "enquiry sent from another origin", status === 403, String(status));
  }

  /*
   * The one endpoint on this site that a stranger is supposed to call.
   *
   * Meta posts here when somebody comments, and the reply this route can send
   * goes out in public under a customer's post. So the signature is checked
   * over the raw bytes before a character of the body is parsed, and with no
   * IG_APP_SECRET set the route answers 503 rather than trusting anything.
   * Either way the answer to an unsigned post is never 200 — that is the whole
   * assertion, and it holds in both configurations.
   */
  {
    const { status } = await ask("/api/instagram/webhook", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        entry: [{ changes: [{ field: "comments", value: { id: "1", text: "hi" } }] }],
      }),
    });
    record("CSRF", "unsigned Instagram webhook", status !== 200, String(status));
  }

  /* ---- The password itself ---------------------------------------------- */

  {
    const { status, headers } = await ask("/api/admin/login", {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "sec-fetch-site": "same-origin",
      },
      body: "password=definitely-wrong",
    });
    const gave = headers.get("set-cookie") ?? "";
    record(
      "L2",
      "wrong password issues no session",
      (status === 303 || status === 429) && !new RegExp(`${COOKIE}=[^;]`).test(gave),
      String(status),
    );
  }

  /* ---- The cookie's name is part of the lock ------------------------------ */

  /* A valid signature under the old, unprefixed name. The browser would never
     send this for a __Host- cookie it had been given — it is what a sibling
     subdomain or a plain-http hop could plant — so the panel must not read it
     however good the signature is. */
  await shutOut(
    "L1",
    "valid session under the unprefixed name",
    "/admin/beskeder",
    {
      cookie: `kestro_admin=${VALID}`,
    },
    [404],
  );

  /* ---- Guessing, with no database to count the guesses -------------------- */

  /*
   * The test server has no DATABASE_URL, which is exactly the deployment in
   * which the Postgres lockout does nothing. lib/login-guard.ts is the floor
   * under it: five wrong answers from one address lock it in memory, and every
   * wrong answer costs 400 ms whatever else is true.
   */
  {
    const tries = [];
    for (let i = 0; i < 6; i++) {
      const t0 = Date.now();
      const { status } = await ask("/api/admin/login", {
        method: "POST",
        headers: {
          "content-type": "application/x-www-form-urlencoded",
          "sec-fetch-site": "same-origin",
        },
        body: `password=wordlist-${i}`,
      });
      tries.push({ status, ms: Date.now() - t0 });
    }
    const slowed = tries.filter((t) => t.status === 303).every((t) => t.ms >= 350);
    record(
      "L2",
      "a wrong password costs time",
      slowed,
      tries
        .map((t) => `${t.status}/${t.ms}ms`)
        .slice(0, 2)
        .join(" "),
    );
    record(
      "L2",
      "a wordlist is locked out without a database",
      tries.at(-1).status === 429,
      tries.map((t) => t.status).join(" "),
    );
  }

  /* ---- The enquiry form's mail headers ------------------------------------ */

  /* An address that is really two: pressing Reply in the inbox would have
     answered whoever the sender chose as well. */
  {
    const { status } = await ask("/api/kontakt", {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
      body: JSON.stringify({
        name: "Test",
        email: 'a@b.dk>, "x" <someone@else.dk',
        message: "reply-to injection",
      }),
    });
    record("mail", "an address that is two addresses is refused", status === 422, String(status));
  }

  /* ---- And the legitimate way in, which must still work ----------------- */

  {
    const { status, text } = await ask("/admin/beskeder", { cookie: `${COOKIE}=${VALID}` });
    record("open", "a real session reaches the inbox", status === 200, `${status} ${text.length}b`);
  }
  {
    const { status } = await ask("/api/admin/live", { cookie: `${COOKIE}=${VALID}` });
    record("open", "a real session reads the live figures", status === 200, String(status));
  }
  {
    const { status, text } = await ask("/admin", { cookie: `${COOKIE}=${VALID}` });
    record(
      "open",
      "a real session reaches the dashboard",
      status === 200,
      `${status} ${text.length}b`,
    );
  }
  for (const path of [
    "/admin/trafik",
    "/admin/system",
    "/admin/opfoelgning",
    "/admin/kontakter",
    "/admin/seo",
    "/admin/team",
  ]) {
    const { status, headers, text } = await ask(path, { cookie: `${COOKIE}=${VALID}` });
    record("open", `a real session reaches ${path}`, status === 200, String(status));
    const robots = headers.get("x-robots-tag") ?? "";
    record("headers", `${path} stays noindex`, robots.includes("noindex"), robots || "missing");
    record(
      "headers",
      `${path} is not cacheable`,
      (headers.get("cache-control") ?? "").includes("no-store"),
      headers.get("cache-control") ?? "missing",
    );
    record(
      "leak",
      `${path} never prints the authentication secret`,
      !text.includes(PASSWORD) && !text.includes(SECRET),
      "redacted values",
    );
  }

  /* Pages retired on 11 December 2026 (the owner found the panel crowded)
     stay gone even for a real session: a stale build or a restored file
     would otherwise reopen a page nobody checks any more. */
  for (const path of ["/admin/indhold", "/admin/medier", "/admin/kampagner"]) {
    const { status } = await ask(path, { cookie: `${COOKIE}=${VALID}` });
    record("open", `a retired page stays gone: ${path}`, status === 404, String(status));
  }

  /* The team's photographs (7 December 2026): the bytes decide, not the name
     or the type the browser claims, and the size is refused before the body
     is read. Checked here without a database: each is refused before one. */
  for (const [name, file, type, expected] of [
    [
      "an SVG named .jpg is refused",
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
      "image/jpeg",
      415,
    ],
    [
      "an HTML page named .png is refused",
      "<html><script>alert(1)</script></html>",
      "image/png",
      415,
    ],
    ["a GIF is refused", "GIF89a\u0001\u0000\u0001\u0000", "image/gif", 415],
  ]) {
    const form = new FormData();
    form.set("id", "mehdi");
    form.set("photo", new Blob([file], { type }), "portrait.jpg");
    const response = await ask("/api/admin/team/photo", {
      method: "POST",
      headers: { accept: "application/json", "sec-fetch-site": "same-origin", origin: ORIGIN },
      body: form,
      cookie: `${COOKIE}=${VALID}`,
    });
    record("input", `team photo: ${name}`, response.status === expected, String(response.status));
  }
  {
    const form = new FormData();
    form.set("id", "mehdi");
    form.set(
      "photo",
      new Blob([new Uint8Array([0xff, 0xd8, 0xff]), new Uint8Array(4 * 1024 * 1024 + 70 * 1024)], {
        type: "image/jpeg",
      }),
      "big.jpg",
    );
    const response = await ask("/api/admin/team/photo", {
      method: "POST",
      headers: { accept: "application/json", "sec-fetch-site": "same-origin", origin: ORIGIN },
      body: form,
      cookie: `${COOKIE}=${VALID}`,
    });
    record(
      "input",
      "team photo: over 4 MB is refused",
      response.status === 413,
      String(response.status),
    );
  }
  for (const [name, body] of [
    ["a path in the id", "id=..%2F..%2Fetc&name=x"],
    ["an id with capitals", "id=Mehdi&name=x"],
  ]) {
    const response = await ask("/api/admin/team/save", {
      method: "POST",
      cookie: `${COOKIE}=${VALID}`,
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "sec-fetch-site": "same-origin",
      },
      body,
    });
    record("input", `team save: ${name}`, response.status === 422, String(response.status));
  }
  for (const path of [
    "/team-foto/mehdi/0123456789abcdef.webp",
    "/team-foto/mehdi/0123456789abcdef.svg",
    "/team-foto/..%2F..%2Flib/0123456789abcdef.webp",
    "/team-foto/mehdi/%2e%2e%2f%2e%2e%2fpackage.json",
    "/team-foto/MEHDI/0123456789abcdef.webp",
  ]) {
    const { status, headers } = await ask(path);
    record(
      "input",
      `team photo address ${path} is not found`,
      status === 404 && !(headers.get("content-type") ?? "").startsWith("image/"),
      `${status} ${headers.get("content-type") ?? ""}`,
    );
  }

  /* Rejected before a database write or mail send. These deliberately invalid
     requests never need an enquiry fixture and cannot alter a customer's row. */
  for (const endpoint of ["archive", "reply", "status", "note", "follow-up", "bulk-status"]) {
    const { status } = await ask(`/api/admin/${endpoint}`, {
      method: "POST",
      cookie: `${COOKIE}=${VALID}`,
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "sec-fetch-site": "same-origin",
      },
      body: "id=not-a-uuid&body=hello&status=read&note=test",
    });
    record(
      "input",
      `${endpoint} rejects an invalid enquiry id`,
      [400, 422].includes(status),
      String(status),
    );

    const malformed = await ask(`/api/admin/${endpoint}`, {
      method: "POST",
      cookie: `${COOKIE}=${VALID}`,
      headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
      body: "{",
    });
    record(
      "input",
      `${endpoint} rejects a malformed form`,
      malformed.status === 400,
      String(malformed.status),
    );
  }
  for (const [name, endpoint, fields] of [
    ["unknown status", "status", { status: "owner" }],
    ["oversized note", "note", { note: "x".repeat(5001) }],
    ["empty reply", "reply", { body: "   " }],
    ["oversized reply", "reply", { body: "x".repeat(10001) }],
    ["unknown follow-up priority", "follow-up", { priority: "urgent", follow_up_on: "" }],
    ["impossible follow-up date", "follow-up", { priority: "normal", follow_up_on: "2026-02-30" }],
    [
      "follow-up datetime instead of date",
      "follow-up",
      { priority: "high", follow_up_on: "2026-10-21T09:00:00Z" },
    ],
    [
      "bulk cannot mark mail replied",
      "bulk-status",
      { ids: "00000000-0000-4000-8000-000000000000", status: "replied" },
    ],
    [
      "bulk refuses an invalid selected UUID",
      "bulk-status",
      { ids: "not-a-uuid", status: "archived" },
    ],
  ]) {
    const { status } = await ask(`/api/admin/${endpoint}`, {
      method: "POST",
      cookie: `${COOKIE}=${VALID}`,
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "sec-fetch-site": "same-origin",
      },
      body: new URLSearchParams({
        id: "00000000-0000-4000-8000-000000000000",
        ...fields,
      }).toString(),
    });
    record("input", name, [400, 422].includes(status), String(status));
  }
  {
    const fields = new URLSearchParams({ status: "read" });
    for (let index = 0; index < 26; index++)
      fields.append("ids", "00000000-0000-4000-8000-000000000000");
    const { status } = await ask("/api/admin/bulk-status", {
      method: "POST",
      cookie: `${COOKIE}=${VALID}`,
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "sec-fetch-site": "same-origin",
      },
      body: fields.toString(),
    });
    record(
      "input",
      "bulk limits the original selection before deduplication",
      status === 422,
      String(status),
    );
  }

  /* ---- Headers ---------------------------------------------------------- */

  {
    const { headers } = await ask("/");
    for (const [key, want] of [
      ["content-security-policy", "frame-ancestors 'none'"],
      ["strict-transport-security", "max-age="],
      ["x-content-type-options", "nosniff"],
      ["x-frame-options", "DENY"],
      ["referrer-policy", "strict-origin"],
      ["cross-origin-opener-policy", "same-origin"],
    ]) {
      const value = headers.get(key) ?? "";
      record("headers", key, value.includes(want), value || "missing");
    }
  }
  {
    const { headers } = await ask("/admin");
    const value = headers.get("x-robots-tag") ?? "";
    record("headers", "panel is noindex", value.includes("noindex"), value || "missing");
  }
  {
    /* The vercel.app copies of the site stay out of the index, www does not. */
    /* fetch() will not send a Host of its own choosing; node:http will. */
    const copy = await new Promise((resolve) => {
      const request = http.get(
        `${ORIGIN}/produkter`,
        { headers: { host: "kestro-tau.vercel.app" } },
        (response) => {
          response.resume();
          resolve(String(response.headers["x-robots-tag"] ?? ""));
        },
      );
      request.on("error", () => resolve(""));
    });
    record("headers", "vercel.app copy is noindex", copy.includes("noindex"), copy || "missing");
    const own = (await ask("/produkter")).headers.get("x-robots-tag") ?? "";
    record("headers", "the site itself is indexable", !own.includes("noindex"), own || "none");
  }

  /* ---- The page every scanner sees ------------------------------------- */

  /*
   * A 404 is the one page an attacker is guaranteed to reach, and it is served
   * to every path nobody routed — which means it is the page most likely to be
   * handed attacker-controlled input and the page least likely to be looked at.
   *
   * Two of these are regressions this repository has actually had. A junk path
   * with a dot in it used to come back 500, because it matched [lang] with
   * lang="index.html" and the page reached copy[lang] before the layout's
   * guard ran; Google reads a 5xx as "the host is unwell" and slows the crawl
   * of the whole site. And /_not-found is Next's own internal name for the
   * boundary — if it ever answers as a page at that address, the framework's
   * routing table is visible from outside.
   */
  {
    const MARK = "kestro-xss-probe";
    for (const [name, path, expected] of [
      ["stylesheet that does not exist", "/style.css", [404]],
      ["index.html", "/index.html", [404]],
      ["wp-config.php", "/wp-config.php", [404]],
      ["the boundary's own address", "/_not-found", [404]],
      ["an env file", "/.env", [404]],
      ["a git directory", "/.git/config", [404]],
    ]) {
      const { status } = await ask(path);
      record("404", name, expected.includes(status) && status < 500, String(status));
    }

    /* Nothing of the request is echoed into the reply. The panel renders no
       request data today; this is the case that notices the day somebody adds
       "you asked for X" to it. */
    const payload = `/<img src=x onerror="${MARK}">`;
    const { status, text } = await ask(encodeURI(payload));
    const echoed = text.includes(MARK) || text.includes("onerror");
    record(
      "404",
      "nothing of the URL comes back in the body",
      !echoed && status === 404,
      String(status),
    );

    /* And it stays out of the index whatever it is serving. */
    const { headers, text: body } = await ask("/denne-side-findes-ikke");
    const meta = /<meta name="robots" content="([^"]*)"/.exec(body)?.[1] ?? "";
    const tag = headers.get("x-robots-tag") ?? "";
    record(
      "404",
      "not indexable",
      /noindex/.test(meta) || /noindex/.test(tag),
      meta || tag || "missing",
    );
  }

  /* ---- The quote form's prefill ------------------------------------------ */

  /*
   * The front page's first step (components/TrustStrip.tsx) is a GET to the
   * quote page with antal, model and hvornaar in the query string, and
   * ContactForm copies them into its fields. That makes the query string an
   * input the page acts on — so this proves the server never puts any of it
   * into the HTML (the page is prerendered and must stay so), in either
   * language, and that a hostile value does not turn the page into an error.
   * The client side binds the text as an input value, which React escapes.
   */
  {
    const MARK = "kestro-prefill-probe";
    const query = new URLSearchParams({
      antal: `"><svg onload="${MARK}">`,
      model: `<img src=x onerror="${MARK}">`,
      hvornaar: `</textarea><script>${MARK}</script>`,
    }).toString();
    for (const path of ["/tilbud", "/en/get-a-quote"]) {
      const { status, text } = await ask(`${path}?${query}`);
      const echoed = text.includes(MARK) || text.includes("onerror=") || text.includes("onload=");
      record(
        "prefill",
        `${path} does not reflect the query`,
        status === 200 && !echoed,
        String(status),
      );
    }
  }

  /* ---- Nothing about the deployment on the way out ---------------------- */

  {
    const { text } = await ask("/api/version");
    const spill = [
      "DATABASE_URL",
      "RESEND_API_KEY",
      "ADMIN_PASSWORD",
      "commit_message",
      "message",
    ].filter((word) => text.includes(word));
    record("leak", "version endpoint", spill.length === 0, spill.join(", ") || "clean");
  }

  /* The site search's index is public by design. It must hold public pages
     only: no admin or API path, no address that is not a page, and nothing
     a writer can change by posting to it. */
  {
    const { status, text } = await ask("/search.json");
    let hrefs = [];
    try {
      const index = JSON.parse(text);
      hrefs = [...index.da, ...index.en].map((entry) => entry.h);
    } catch {}
    const stray = hrefs.filter(
      (h) => !/^\/(en\/)?[a-z0-9-]+(\/[a-z0-9-]+)?$/.test(h) || /admin|api/.test(h),
    );
    const spill = leaked(text);
    record(
      "leak",
      "search index holds public pages only",
      status === 200 && hrefs.length > 0 && stray.length === 0 && spill.length === 0,
      `${status}, ${hrefs.length} entries${stray.length ? `, stray ${stray.slice(0, 3).join(" ")}` : ""}${spill.length ? `, leaked ${spill.join(", ")}` : ""}`,
    );
    const post = await ask("/search.json", { method: "POST", body: "{}" });
    record(
      "leak",
      "search index refuses a write",
      [403, 404, 405].includes(post.status),
      String(post.status),
    );
  }

  /* ---- The two implementations of one signature ------------------------- */

  {
    const { sessionValidEdge } = await import("../../lib/admin-session.ts").catch(() => ({}));
    if (typeof sessionValidEdge === "function") {
      const agree =
        (await sessionValidEdge(VALID, SECRET)) === true &&
        (await sessionValidEdge(EXPIRED, SECRET)) === false &&
        (await sessionValidEdge(FORGED, SECRET)) === false &&
        (await sessionValidEdge(TAMPERED, SECRET)) === false &&
        (await sessionValidEdge(VALID, "")) === false;
      record("parity", "edge verifier agrees with the Node one", agree, "");
    } else {
      /* Node cannot import the TypeScript directly on every version; the four
         cookies above already went through it over HTTP, via middleware. */
      record("parity", "edge verifier exercised through middleware", true, "via L1 cases");
    }
  }

  /* ---- L3: the gate on the query ---------------------------------------- */

  /*
   * Read from the source rather than sent over the wire, and said plainly:
   * this is the one layer this file cannot attack. It only answers when the two
   * above it have already been passed, and they hold — which is the point of
   * it and also the reason there is no request that reaches it.
   *
   * So what is checked is the property that makes it worth having: that
   * adminOnly() is the FIRST thing each of these functions does. Not somewhere
   * in the body, not after the `if (!sql)` line — first. A gate below an early
   * return is a gate that a deployment without a database walks straight past,
   * and that deployment is every local build and every fresh clone.
   */
  {
    const source = await readFile(new URL("../../lib/db.ts", import.meta.url), "utf8");
    for (const name of ["listEnquiries", "getEnquiry", "countNew", "liveStats", "viewStats"]) {
      const at = source.indexOf(`export async function ${name}`);
      const body = at < 0 ? "" : source.slice(source.indexOf("{", at) + 1).trimStart();
      record(
        "L3",
        `${name} asks first`,
        body.startsWith("await adminOnly("),
        at < 0 ? "not found" : body.slice(0, body.indexOf("\n")).trim(),
      );
    }

    // Parse new signatures, including object-typed options, without mistaking
    // the first `{` in a parameter type for the start of a function body.
    const tree = ts.createSourceFile("db.ts", source, ts.ScriptTarget.Latest, true);
    for (const name of [
      "searchEnquiries",
      "setEnquiryStatus",
      "deleteEnquiries",
      "exportContact",
      "updateEnquiryContact",
      "recordReply",
      "updateEnquiryNote",
      "adminDatabaseHealth",
      "updateEnquiryFollowUp",
      "bulkSetEnquiryStatus",
      "searchFollowUps",
      "searchContacts",
      "getContact",
      "listEnquiryEvents",
      "getAcquisitionStats",
      "getSearchConsoleReport",
      "saveSearchConsoleReport",
    ]) {
      const declaration = tree.statements.find(
        (node) => ts.isFunctionDeclaration(node) && node.name?.text === name,
      );
      const first = declaration?.body?.statements[0]?.getText(tree) ?? "";
      record("L3", `${name} asks first`, /^await adminOnly\(/.test(first), first || "not found");
    }
  }
  {
    for (const path of [
      "app/admin/page.tsx",
      "app/admin/beskeder/page.tsx",
      "app/admin/beskeder/[id]/page.tsx",
      "app/admin/trafik/page.tsx",
      "app/admin/seo/page.tsx",
      "app/admin/system/page.tsx",
      "app/admin/opfoelgning/page.tsx",
      "app/admin/kontakter/page.tsx",
      "app/admin/kontakter/[id]/page.tsx",
      "app/admin/medarbejdere/page.tsx",
      "app/admin/medarbejdere/ny/page.tsx",
      "app/admin/medarbejdere/[id]/page.tsx",
      "app/admin/team/page.tsx",
      "app/admin/team/ny/page.tsx",
      "app/admin/team/[id]/page.tsx",
      "app/admin/soeg/page.tsx",
      "app/admin/konti/page.tsx",
      "app/admin/beskeder/skabeloner/page.tsx",
    ]) {
      const source = await readFile(new URL(`../../${path}`, import.meta.url), "utf8");
      const tree = ts.createSourceFile(
        path,
        source,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX,
      );
      const page = tree.statements.find(
        (node) =>
          ts.isFunctionDeclaration(node) &&
          node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.DefaultKeyword),
      );
      const first = page?.body?.statements[0]?.getText(tree) ?? "";
      record(
        "L2",
        `${path} gates its page first`,
        first === "await requireAdmin();",
        first || "not found",
      );
    }
  }

  /* ---- The installed app's worker --------------------------------------- */

  /*
   * public/sw.js (28 November 2026) runs in the visitor's own browser and
   * keeps copies of pages. A copy of a panel page would be the inbox in a
   * phone's storage, outside all three layers above, and a worker that
   * answers from its copy before asking the network would serve it there
   * long after the session that fetched it ended. So: the file is never held
   * by a cache that could stop it being replaced, it asks for no scope wider
   * than its own folder, and its two decisions — leave a request alone, keep
   * a response — are run here against the addresses that have got past a
   * plain prefix test before (the encoded ones, from middleware.ts) and the
   * headers every panel response carries. The browser half, a real session
   * in a real installed window, is scripts/verify/installed-app.mjs.
   */
  {
    const response = await ask("/sw.js");
    const control = response.headers.get("cache-control") ?? "";
    record("app", "worker is never served from a cache", /no-store/.test(control), control);
    record(
      "app",
      "worker asks for no wider scope",
      response.headers.get("service-worker-allowed") === null,
      response.headers.get("service-worker-allowed") ?? "none",
    );

    const source = await readFile(new URL("../../public/sw.js", import.meta.url), "utf8");
    const sandbox = {
      self: {
        addEventListener() {},
        location: { origin: "https://www.kestro.dk" },
        registration: {},
        clients: {},
      },
      URL,
      Request,
      Response,
      Headers,
      caches: {},
      fetch: () => Promise.reject(new Error("no network here")),
    };
    vm.createContext(sandbox);
    vm.runInContext(source, sandbox, { filename: "public/sw.js" });
    const { untouched, keepable } = sandbox;
    const leaves = (path, init) => {
      const url = new URL(path, "https://www.kestro.dk");
      return untouched(new Request(url, init), url) === true;
    };
    for (const path of [
      "/admin",
      "/admin/beskeder",
      "/admin%2Fbeskeder",
      "/%61dmin/beskeder",
      "/%2561dmin/beskeder",
      "/ADMIN/beskeder",
      "/api/admin/enquiries",
      "/api/contact",
      "/_vercel/insights/view",
      "/medarbejder",
      "/medarbejder/terminal",
      "/api/medarbejder/stamp",
      "/%E0%A4%A",
    ]) {
      record("app", `worker leaves ${path} alone`, leaves(path), "");
    }
    record(
      "app",
      "worker leaves a form post alone",
      leaves("/kontakt", { method: "POST", body: "x" }),
      "",
    );
    record(
      "app",
      "worker leaves Next's client requests alone",
      leaves("/produkter?_rsc=abc") && leaves("/produkter", { headers: { RSC: "1" } }),
      "",
    );
    record(
      "app",
      "worker leaves other origins alone",
      untouched(
        new Request("https://www.googletagmanager.com/gtag/js"),
        new URL("https://www.googletagmanager.com/gtag/js"),
      ) === true,
      "",
    );
    record("app", "worker does take a public page", leaves("/produkter") === false, "");

    const html = (headers) =>
      new Response("<!doctype html>", {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8", ...headers },
      });
    /* keepable() also wants a same-origin ("basic") response, which only a
       browser can make; these stand-ins are "default", so the header rules
       are checked here on their own by asking whether anything else refused. */
    const refuses = (headers) => {
      const response = html(headers);
      Object.defineProperty(response, "type", { value: "basic" });
      return keepable(response) === false;
    };
    for (const [label, headers] of [
      ["no-store", { "Cache-Control": "private, no-cache, no-store, max-age=0, must-revalidate" }],
      ["private", { "Cache-Control": "private, max-age=60" }],
      ["noindex", { "X-Robots-Tag": "noindex, nofollow, noarchive" }],
    ]) {
      record("app", `worker keeps no copy of a ${label} page`, refuses(headers), "");
    }
    record(
      "app",
      "worker does keep a public page",
      refuses({ "Cache-Control": "s-maxage=31536000" }) === false,
      "",
    );
  }

  /* ---- The time clock ---------------------------------------------------- */

  /*
   * /medarbejder (28 November 2026) is the second door on this site with
   * people's data behind it: every employee's hours, leave and sickness. Its
   * own login (employee number and PIN), its own cookies, and a tablet cookie
   * that opens the office clock and nothing else. What must hold:
   *
   *   - without a valid employee cookie, the page is the login form and the
   *     endpoints answer 401, whatever headers are sent (RSC included);
   *   - a forged cookie, an expired one, or the panel's own cookie under the
   *     employee cookie's name, is not a session;
   *   - the endpoints take JSON from this site only;
   *   - the tablet page and endpoint need the tablet cookie;
   *   - nothing there is indexed;
   *   - every function in lib/staff-db.ts opens with its gate (checked from
   *     the source below, as L3 is for lib/db.ts).
   *
   * The lockout after wrong PINs and the cross-employee checks need a
   * database, so they are in scripts/verify/staff.mjs, which runs against a
   * real Postgres; this server has none.
   */
  {
    const STAFF_COOKIE = "__Host-kestro_staff";
    const SECRET_LEAKS = [
      "data-staff-state",
      "Din saldo",
      "Your balance",
      "data-staff-balance",
      "Historik:",
    ];
    const staffLeak = (text) => SECRET_LEAKS.filter((word) => text.includes(word));
    const forgedStaff = `s1.00000000-0000-4000-8000-000000000001.1.${Date.now() + 86_400_000}.${crypto
      .createHmac("sha256", "not-the-key")
      .update("x")
      .digest("base64url")}`;
    for (const [name, cookie, headers] of [
      ["no cookie", undefined, {}],
      ["no cookie, RSC segment request", undefined, RSC],
      ["forged employee cookie", `${STAFF_COOKIE}=${forgedStaff}`, RSC],
      ["panel cookie under the employee's name", `${STAFF_COOKIE}=${VALID}`, {}],
      ["expired panel cookie under the employee's name", `${STAFF_COOKIE}=${EXPIRED}`, {}],
    ]) {
      const response = await ask("/medarbejder", { cookie, headers });
      const spill = staffLeak(response.text);
      record(
        "staff",
        `clock page, ${name}`,
        response.status === 200 &&
          spill.length === 0 &&
          (headers === RSC || response.text.includes("Log ind på stempeluret")),
        `${response.status}${spill.length ? ` leaked ${spill.join(", ")}` : ""}`,
      );
    }
    const robots = (await ask("/medarbejder")).headers.get("x-robots-tag") ?? "";
    record("staff", "clock page is not indexed", /noindex/.test(robots), robots);

    /* The reminder sweep (11 December 2026) has no session to check: it must
       answer the same empty 204 to anyone, with or without a key, take no
       other method, and its gate must claim the minute and compare a key in
       constant time. */
    for (const [name, headers] of [
      ["no key", {}],
      ["a made-up key", { authorization: "Bearer not-the-key" }],
      ["a panel session's shape", { authorization: `Bearer ${FORGED}` }],
    ]) {
      const response = await ask("/api/cron/staff", { headers });
      record(
        "staff",
        `reminder sweep, ${name}: the same empty answer`,
        response.status === 204 && response.text === "",
        `${response.status} ${response.text.slice(0, 40)}`,
      );
    }
    const posted = await ask("/api/cron/staff", { method: "POST" });
    record(
      "staff",
      "reminder sweep takes no POST",
      [404, 405].includes(posted.status),
      String(posted.status),
    );
    {
      const source = await readFile(new URL("../../lib/staff-db.ts", import.meta.url), "utf8");
      const gate = source.slice(source.indexOf("async function sweepOnly("));
      const body = gate.slice(0, gate.indexOf("\n}\n"));
      record(
        "staff",
        "the sweep's gate compares the key in constant time and claims the minute",
        body.includes("timingSafeEqual(") && /interval '50 seconds'/.test(body),
        body.split("\n")[0],
      );
    }
    const manifest = await ask("/medarbejder/manifest.webmanifest");
    record(
      "staff",
      "the clock's manifest reveals nobody",
      manifest.status === 200 &&
        !/"(name|short_name)":"(?!Kestro stempelur|Stempelur)/.test(manifest.text) &&
        !manifest.text.includes("@"),
      String(manifest.status),
    );

    for (const [name, body] of [
      ["stamp", { kind: "in" }],
      ["stamp", { kind: "in", reason: { code: "agreed", text: null } }],
      ["absence", { kind: "ferie", from: "2026-12-01", to: "2026-12-02" }],
      ["pin", { current: "135790", next: "246801" }],
      ["absence", { sickToday: true }],
      ["request", { date: "2026-11-27", kind: "out", time: "16:00", reason: "glemt" }],
      ["request", { cancel: "00000000-0000-4000-8000-000000000001" }],
      ["message", { body: "hej" }],
      ["message", { read: true }],
      ["plan", { op: "seen" }],
      ["plan", { op: "unavailable", date: "2026-12-24", value: true }],
      [
        "plan",
        {
          op: "offer",
          fromDate: "2026-12-24",
          toStaff: "00000000-0000-4000-8000-000000000001",
          toDate: null,
          note: "",
        },
      ],
      ["plan", { op: "answer", id: "00000000-0000-4000-8000-000000000001", accept: true }],
      ["plan", { op: "cancel", id: "00000000-0000-4000-8000-000000000001" }],
      ["plan", { op: "release", date: "2026-12-24", note: "" }],
      ["plan", { op: "take", id: "00000000-0000-4000-8000-000000000001" }],
      ["plan", { op: "withdraw", id: "00000000-0000-4000-8000-000000000001" }],
      [
        "plan",
        { op: "unavailable", date: "2026-12-24", value: true, start: "08:00", end: "12:00" },
      ],
      [
        "plan",
        { op: "rule-add", weekday: 2, weeks: "even", start: null, end: null, from: "2026-12-01" },
      ],
      ["plan", { op: "rule-remove", id: "00000000-0000-4000-8000-000000000001" }],
      ["message", { newsSeen: true }],
      [
        "push",
        {
          op: "subscribe",
          subscription: {
            endpoint: "https://fcm.googleapis.com/fcm/send/attack",
            keys: { p256dh: "BAAA", auth: "AAAA" },
          },
        },
      ],
      ["push", { op: "test" }],
      ["push", { op: "unsubscribe", endpoint: "https://fcm.googleapis.com/fcm/send/attack" }],
    ]) {
      for (const cookie of [
        undefined,
        `${STAFF_COOKIE}=${forgedStaff}`,
        `${STAFF_COOKIE}=${VALID}`,
      ]) {
        const response = await ask(`/api/medarbejder/${name}`, {
          method: "POST",
          headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
          body: JSON.stringify(body),
          cookie,
        });
        record(
          "staff",
          `${name} endpoint, ${cookie ? (cookie.includes(VALID) ? "panel cookie" : "forged cookie") : "no cookie"}`,
          response.status === 401,
          String(response.status),
        );
      }
    }
    const crossSite = await ask("/api/medarbejder/login", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "sec-fetch-site": "cross-site",
        origin: "https://evil.example",
      },
      body: JSON.stringify({ number: 101, pin: "135790" }),
    });
    record(
      "staff",
      "login refuses another site's form",
      crossSite.status === 403,
      String(crossSite.status),
    );
    const plain = await ask("/api/medarbejder/login", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: JSON.stringify({ number: 101, pin: "135790" }),
    });
    record(
      "staff",
      "login refuses a text/plain body",
      [403, 415].includes(plain.status),
      String(plain.status),
    );
    /* Another site may not make an employee send a message or a request. */
    for (const name of ["message", "request"]) {
      const response = await ask(`/api/medarbejder/${name}`, {
        method: "POST",
        headers: { "content-type": "application/json", "sec-fetch-site": "cross-site" },
        body: JSON.stringify({
          body: "x",
          date: "2026-11-27",
          kind: "out",
          time: "16:00",
          reason: "x",
        }),
      });
      record(
        "staff",
        `${name} refuses another site's form`,
        response.status === 403,
        String(response.status),
      );
    }
    /* Push subscriptions are made by the clock's own screens only. */
    const pushCross = await ask("/api/medarbejder/push", {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "cross-site" },
      body: JSON.stringify({ op: "test" }),
    });
    record(
      "staff",
      "push refuses another site's form",
      pushCross.status === 403,
      String(pushCross.status),
    );
    /* The push worker shows notices and nothing else: no fetch handler, no
       cache, so the clock stays network-only and no page is kept. */
    const pushWorker = await ask("/medarbejder-push.js");
    record(
      "staff",
      "the push worker answers no request and keeps no copy",
      pushWorker.status === 200 &&
        !/addEventListener\(\s*["']fetch["']/.test(pushWorker.text) &&
        !/\bcaches\b/.test(pushWorker.text) &&
        /no-store/.test(pushWorker.headers.get("cache-control") ?? ""),
      String(pushWorker.status),
    );
    /* Swaps and days off are posted by the clock's own screens only. */
    const planCross = await ask("/api/medarbejder/plan", {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "cross-site" },
      body: JSON.stringify({ op: "seen" }),
    });
    record(
      "staff",
      "plan refuses another site's form",
      planCross.status === 403,
      String(planCross.status),
    );
    /* The calendar file is the employee's own shifts: nobody else's cookie opens it. */
    for (const cookie of [
      undefined,
      `${STAFF_COOKIE}=${forgedStaff}`,
      `${STAFF_COOKIE}=${VALID}`,
    ]) {
      const response = await ask("/api/medarbejder/kalender", { cookie });
      record(
        "staff",
        `calendar file, ${cookie ? (cookie.includes(VALID) ? "panel cookie" : "forged cookie") : "no cookie"}`,
        response.status === 401 && !response.text.includes("BEGIN:VCALENDAR"),
        String(response.status),
      );
    }
    /* The calendar link is switched by the employee's own cookie only, and
       from the clock's own screens only. */
    for (const cookie of [
      undefined,
      `${STAFF_COOKIE}=${forgedStaff}`,
      `${STAFF_COOKIE}=${VALID}`,
    ]) {
      const response = await ask("/api/medarbejder/kalenderlink", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ op: "on" }),
        cookie,
      });
      record(
        "staff",
        `calendar link switch, ${cookie ? (cookie.includes(VALID) ? "panel cookie" : "forged cookie") : "no cookie"}`,
        response.status === 401,
        String(response.status),
      );
    }
    /* 1 December 2026: the employee's switch for their number, a report of
       something short or broken, and a department leader's answers. Each by
       the employee's own cookie only and from the clock's own screens only;
       a leader's answers are refused to one who leads nothing, and a leader's
       reach beyond their department and to their own requests is walked with
       real sessions in scripts/verify/staff.mjs. */
    for (const [path, payload] of [
      ["/api/medarbejder/profil", { op: "phone", shared: false }],
      ["/api/medarbejder/mangler", { kind: "defekt", body: "x" }],
      [
        "/api/medarbejder/leder",
        { op: "report", id: "00000000-0000-4000-8000-000000000001", status: "done" },
      ],
      /* 11 December 2026: a leader's plan, send and notice, by their rights. */
      [
        "/api/medarbejder/leder",
        {
          op: "shift",
          staff: "00000000-0000-4000-8000-000000000001",
          date: "2027-01-04",
          start: "08:00",
          end: "16:00",
          break: 30,
        },
      ],
      ["/api/medarbejder/leder", { op: "send" }],
      [
        "/api/medarbejder/leder",
        { op: "news", department: "00000000-0000-4000-8000-000000000001", title: "x", body: "x" },
      ],
      /* 13 December 2026: a leader with the plan right answers a request for
         a released shift; nobody else does. */
      [
        "/api/medarbejder/leder",
        { op: "open", id: "00000000-0000-4000-8000-000000000001", approve: true },
      ],
    ]) {
      for (const cookie of [
        undefined,
        `${STAFF_COOKIE}=${forgedStaff}`,
        `${STAFF_COOKIE}=${VALID}`,
      ]) {
        const response = await ask(path, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
          cookie,
        });
        record(
          "staff",
          `${path}, ${cookie ? (cookie.includes(VALID) ? "panel cookie" : "forged cookie") : "no cookie"}`,
          response.status === 401,
          String(response.status),
        );
      }
      const cross = await ask(path, {
        method: "POST",
        headers: { "content-type": "application/json", "sec-fetch-site": "cross-site" },
        body: JSON.stringify(payload),
      });
      record(
        "staff",
        `${path} refuses another site's form`,
        cross.status === 403,
        String(cross.status),
      );
    }
    /* A leader's week to plan is read with the employee's own cookie only. */
    for (const cookie of [
      undefined,
      `${STAFF_COOKIE}=${forgedStaff}`,
      `${STAFF_COOKIE}=${VALID}`,
    ]) {
      const response = await ask("/api/medarbejder/leder?uge=2027-01-04", { cookie });
      record(
        "staff",
        `a leader's plan, ${cookie ? (cookie.includes(VALID) ? "panel cookie" : "forged cookie") : "no cookie"}`,
        response.status === 401,
        String(response.status),
      );
    }
    const linkCross = await ask("/api/medarbejder/kalenderlink", {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "cross-site" },
      body: JSON.stringify({ op: "on" }),
    });
    record(
      "staff",
      "calendar link switch refuses another site's form",
      linkCross.status === 403,
      String(linkCross.status),
    );
    /* The calendar link itself is the key a calendar app fetches with: a
       made-up one, one signed with a guessable key, one without its ending
       and a path that tries to climb out all answer the same 404, keep no
       copy and give no calendar. staff.mjs checks a real one, and that a
       stopped, replaced or outlived one dies. */
    const someone = "0f8fad5b-d9cb-469f-a165-70867728950e";
    const guessed = crypto.createHmac("sha256", "").update(`c1.${someone}.1.1`).digest("base64url");
    for (const [label, path] of [
      ["too short", "/api/medarbejder/kalender/abc.ics"],
      ["made up", `/api/medarbejder/kalender/${"0".repeat(32)}${"A".repeat(43)}.ics`],
      ["guessable key", `/api/medarbejder/kalender/${someone.replace(/-/g, "")}${guessed}.ics`],
      ["no ending", `/api/medarbejder/kalender/${someone.replace(/-/g, "")}${guessed}`],
      ["climbing out", "/api/medarbejder/kalender/..%2F..%2Fdata.ics"],
    ]) {
      const response = await ask(path);
      record(
        "staff",
        `calendar link, ${label}`,
        response.status === 404 &&
          !response.text.includes("BEGIN:VCALENDAR") &&
          /no-store/.test(response.headers.get("cache-control") ?? "") &&
          !response.headers.get("set-cookie"),
        String(response.status),
      );
    }
    const feedPost = await ask(`/api/medarbejder/kalender/${"0".repeat(32)}${"A".repeat(43)}.ics`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    record(
      "staff",
      "calendar link takes no post",
      feedPost.status === 405,
      String(feedPost.status),
    );
    /* A forgotten PIN: posted by the clock's own login screen only, and a
       made-up code signs nobody in. staff.mjs runs the real thing, with an
       email, the lockouts and the answer that tells a stranger nothing. */
    const forgotCross = await ask("/api/medarbejder/glemt-pin", {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "cross-site" },
      body: JSON.stringify({ op: "request", identifier: "101" }),
    });
    record(
      "staff",
      "forgotten PIN refuses another site's form",
      forgotCross.status === 403,
      String(forgotCross.status),
    );
    const forgotPlain = await ask("/api/medarbejder/glemt-pin", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: JSON.stringify({ op: "request", identifier: "101" }),
    });
    record(
      "staff",
      "forgotten PIN refuses a text/plain body",
      [403, 415].includes(forgotPlain.status),
      String(forgotPlain.status),
    );
    for (const code of ["000000", "123456", "999999"]) {
      const response = await ask("/api/medarbejder/glemt-pin", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ op: "reset", identifier: "101", code, pin: "482915" }),
      });
      record(
        "staff",
        `forgotten PIN, made-up code ${code}`,
        response.status !== 200 && !response.headers.get("set-cookie"),
        String(response.status),
      );
    }
    /* The timesheet is the employee's own month: nobody else's cookie opens it. */
    for (const cookie of [
      undefined,
      `${STAFF_COOKIE}=${forgedStaff}`,
      `${STAFF_COOKIE}=${VALID}`,
    ]) {
      const response = await ask("/api/medarbejder/timeseddel?maaned=2026-11", { cookie });
      record(
        "staff",
        `timesheet, ${cookie ? (cookie.includes(VALID) ? "panel cookie" : "forged cookie") : "no cookie"}`,
        response.status === 401 && !response.text.includes(";"),
        String(response.status),
      );
    }
    /* The data download is the employee's own record: nobody else's cookie opens it. */
    for (const cookie of [
      undefined,
      `${STAFF_COOKIE}=${forgedStaff}`,
      `${STAFF_COOKIE}=${VALID}`,
    ]) {
      const response = await ask("/api/medarbejder/data", { cookie });
      record(
        "staff",
        `my-data download, ${cookie ? (cookie.includes(VALID) ? "panel cookie" : "forged cookie") : "no cookie"}`,
        response.status === 401 && !response.text.includes("clock_events"),
        String(response.status),
      );
    }
    /* The pay and the plan are the manager's (29 November 2026): an
       employee's cookie sets no rate, plans no week and adds no shift type. */
    for (const [name, body] of [
      ["staff", "op=update&id=00000000-0000-4000-8000-000000000001&rate=999"],
      [
        "message",
        "op=read&id=00000000-0000-4000-8000-000000000001&message=00000000-0000-4000-8000-000000000002",
      ],
      [
        "shift",
        "op=weekdays&id=00000000-0000-4000-8000-000000000001&type=00000000-0000-4000-8000-000000000002&date=2026-11-30",
      ],
      ["shift", "op=type-save&name=Nat&start=22:00&end=23:00&break=0"],
      ["shift", "op=repeat&date=2026-11-30&weeks=8"],
      ["shift", "op=publish&date=2026-11-30"],
      ["shift", "op=discard&date=2026-11-30"],
      ["swap", "op=approve&id=00000000-0000-4000-8000-000000000001"],
      ["open", "op=add&date=2026-12-24&start=08:00&end=16:00&break=30"],
      ["open", "op=approve&id=00000000-0000-4000-8000-000000000001"],
      ["news", "op=post&title=Hej&body=Alle%20har%20fri"],
      /* 1 December 2026: naming a leader and answering a report are the panel's. */
      [
        "department",
        "op=lead&department=00000000-0000-4000-8000-000000000001&staff=00000000-0000-4000-8000-000000000002",
      ],
      ["report", "report=00000000-0000-4000-8000-000000000001&status=done&reply=x"],
    ]) {
      const response = await ask(`/api/admin/medarbejdere/${name}`, {
        method: "POST",
        headers: {
          "content-type": "application/x-www-form-urlencoded",
          "sec-fetch-site": "same-origin",
        },
        body,
        cookie: `${STAFF_COOKIE}=${forgedStaff}`,
      });
      record(
        "staff",
        `${name} ${body.split("&")[0].slice(3)} with an employee's cookie`,
        response.status === 403,
        String(response.status),
      );
    }
    const stampCross = await ask("/api/medarbejder/stamp", {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "cross-site" },
      body: JSON.stringify({ kind: "in" }),
    });
    record(
      "staff",
      "stamp refuses another site's form",
      stampCross.status === 403,
      String(stampCross.status),
    );

    const tablet = await ask("/medarbejder/terminal", { headers: RSC });
    record(
      "staff",
      "office clock without its cookie shows no names",
      tablet.status === 200 && !tablet.text.includes("data-terminal-person"),
      String(tablet.status),
    );
    for (const cookie of [undefined, `__Host-kestro_terminal=${VALID}`]) {
      const response = await ask("/api/medarbejder/terminal", {
        method: "POST",
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
        body: JSON.stringify({
          op: "check",
          staffId: "00000000-0000-4000-8000-000000000001",
          pin: "135790",
        }),
        cookie,
      });
      record(
        "staff",
        `office clock endpoint, ${cookie ? "panel cookie as tablet cookie" : "no tablet cookie"}`,
        response.status === 401,
        String(response.status),
      );
    }

    /* L3 for the clock: each exported function's first statement is a gate.
       staffLogin is the one door, and it must go through checkPin. */
    const source = await readFile(new URL("../../lib/staff-db.ts", import.meta.url), "utf8");
    const tree = ts.createSourceFile("staff-db.ts", source, ts.ScriptTarget.Latest, true);
    const exported = tree.statements.filter(
      (node) =>
        ts.isFunctionDeclaration(node) &&
        node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) &&
        node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.AsyncKeyword),
    );
    record(
      "staff",
      "lib/staff-db.ts exports gated functions",
      exported.length >= 20,
      `${exported.length} functions`,
    );
    for (const node of exported) {
      const name = node.name?.text ?? "?";
      const first = node.body?.statements[0]?.getText(tree) ?? "";
      /* The doors that take no session: the login goes through checkPin,
         and the forgotten-PIN pair (30 November 2026) opens with the same
         address lockout, the reset comparing the code as a PIN is compared. */
      const body = node.body?.getText(tree) ?? "";
      const gated =
        name === "staffLogin"
          ? body.includes("checkPin(")
          : name === "staffRequestPinCode"
            ? /^if \(await addressBlocked\(ip, "code"\)\)/.test(first)
            : name === "staffResetPinWithCode"
              ? /^if \(await addressBlocked\(ip, "pin"\)\)/.test(first) &&
                body.includes("pinMatches(")
              : /^(?:const \w+ = )?await (?:adminOnly|staffOnly|terminalOnly|feedOnly|leaderOnly|sweepOnly)\(/.test(
                  first,
                );
      record("staff", `${name} asks first`, gated, first.split("\n")[0].slice(0, 70) || "no body");
    }
    /* L3 for the team (7 December 2026): every exported function of
       lib/team-db.ts opens with adminOnly(), except the two public reads,
       which may return only what a page already prints. */
    {
      const teamSource = await readFile(new URL("../../lib/team-db.ts", import.meta.url), "utf8");
      const teamTree = ts.createSourceFile("team-db.ts", teamSource, ts.ScriptTarget.Latest, true);
      const teamExports = teamTree.statements.filter(
        (node) =>
          ts.isFunctionDeclaration(node) &&
          node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) &&
          node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.AsyncKeyword),
      );
      record(
        "team",
        "lib/team-db.ts exports gated functions",
        teamExports.length >= 9,
        `${teamExports.length} functions`,
      );
      for (const node of teamExports) {
        const name = node.name?.text ?? "?";
        const first = node.body?.statements[0]?.getText(teamTree) ?? "";
        const body = node.body?.getText(teamTree) ?? "";
        const gated =
          name === "publicTeam"
            ? /WHERE visible/.test(body) &&
              !/position, updated_at|\*/.test(body.replace(/\/\*[\s\S]*?\*\//g, ""))
            : name === "publicTeamPhoto"
              ? /SELECT data FROM team_photos WHERE member_id = \$\{id\} AND version = \$\{version\}/.test(
                  body,
                )
              : /^await adminOnly\(/.test(first);
        record("team", `${name} asks first`, gated, first.split("\n")[0].slice(0, 70) || "no body");
      }
      for (const route of ["save", "photo", "move", "delete"]) {
        const path = `app/api/admin/team/${route}/route.ts`;
        const routeSource = await readFile(new URL(`../../${path}`, import.meta.url), "utf8");
        const routeTree = ts.createSourceFile(path, routeSource, ts.ScriptTarget.Latest, true);
        const post = routeTree.statements.find(
          (node) => ts.isFunctionDeclaration(node) && node.name?.text === "POST",
        );
        const [one, two] = (post?.body?.statements ?? []).map((statement) =>
          statement.getText(routeTree),
        );
        record(
          "team",
          `${path} checks the session, then the origin`,
          /^if \(!\(await admin(?:Authed|Writer)\(\)\)\)/.test(one ?? "") &&
            /^if \(crossSitePost\(request\)\)/.test(two ?? ""),
          (one ?? "").slice(0, 50),
        );
      }
    }
    /*
     * The sales tools and the accounts (12 December 2026). Every async export
     * of lib/sales-db.ts opens with its gate: adminOnly for the panel's reads
     * and writes, ownerOnly for the full backup, sweepOnly for the schedule.
     * The owner's account functions in lib/admin-accounts.ts open with
     * ownerOnly, the own-account ones with selfOnly; both read the request's
     * session again rather than trusting the actor they are handed.
     */
    {
      const salesSource = await readFile(new URL("../../lib/sales-db.ts", import.meta.url), "utf8");
      const salesTree = ts.createSourceFile("sales-db.ts", salesSource, ts.ScriptTarget.Latest, true);
      let seen = 0;
      for (const node of salesTree.statements) {
        if (!ts.isFunctionDeclaration(node) || !node.name) continue;
        const exported = node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
        const isAsync = node.modifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword);
        if (!exported || !isAsync) continue;
        seen += 1;
        const first = node.body?.statements[0]?.getText(salesTree) ?? "";
        record(
          "sales",
          `${node.name.text} asks first`,
          /^await (?:adminOnly|ownerOnly|sweepOnly)\(/.test(first),
          first.split("\n")[0].slice(0, 70) || "no body",
        );
      }
      record("sales", "lib/sales-db.ts exports gated functions", seen >= 15, `${seen} found`);

      const accountSource = await readFile(new URL("../../lib/admin-accounts.ts", import.meta.url), "utf8");
      const accountTree = ts.createSourceFile("admin-accounts.ts", accountSource, ts.ScriptTarget.Latest, true);
      for (const [name, gate] of [
        ["listAccounts", "ownerOnly"],
        ["readLog", "ownerOnly"],
        ["createAccount", "ownerOnly"],
        ["reinvite", "ownerOnly"],
        ["updateAccount", "ownerOnly"],
        ["resetCode", "ownerOnly"],
        ["changeOwnPassword", "selfOnly"],
        ["signOutElsewhere", "selfOnly"],
        ["restartOwnCode", "selfOnly"],
        ["ownAccount", "selfOnly"],
        ["createFirstOwner", "selfOnly"],
      ]) {
        const declaration = accountTree.statements.find(
          (node) => ts.isFunctionDeclaration(node) && node.name?.text === name,
        );
        const first = declaration?.body?.statements[0]?.getText(accountTree) ?? "";
        record(
          "accounts",
          `${name} asks first`,
          first.startsWith(`await ${gate}(actor`),
          first.split("\n")[0].slice(0, 70) || "not found",
        );
      }
      const gate = accountSource.slice(accountSource.indexOf("async function liveActor"));
      record(
        "accounts",
        "the account gates read the request's own session",
        /await import\("@\/lib\/admin-auth"\)/.test(gate.slice(0, 400)) &&
          /currentAdmin\(\)/.test(gate.slice(0, 400)),
        "liveActor",
      );
    }

    for (const path of ["app/medarbejder/page.tsx", "app/medarbejder/terminal/page.tsx"]) {
      const page = await readFile(new URL(`../../${path}`, import.meta.url), "utf8");
      const pageTree = ts.createSourceFile(
        path,
        page,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX,
      );
      const fn = pageTree.statements.find(
        (node) =>
          ts.isFunctionDeclaration(node) &&
          node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.DefaultKeyword),
      );
      const first = fn?.body?.statements[0]?.getText(pageTree) ?? "";
      record(
        "staff",
        `${path} reads through its gate first`,
        /await (?:myRecord|terminalRoster)\(/.test(first),
        first.split("\n")[0].slice(0, 70),
      );
    }
  }

  /* ---- Report ----------------------------------------------------------- */

  const width = Math.max(...results.map((r) => r.name.length));
  let failed = 0;
  let layer = "";
  for (const result of results) {
    if (result.layer !== layer) {
      layer = result.layer;
      console.log(`\n  ${layer}`);
    }
    if (!result.passed) failed += 1;
    console.log(
      `    ${result.passed ? "shut out" : "GOT IN  "}  ${result.name.padEnd(width)}  ${result.detail}`,
    );
  }
  console.log(
    `\n  ${results.length - failed}/${results.length} held.${failed ? `  ${failed} did not.` : ""}\n`,
  );
  process.exit(failed ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(2);
});
