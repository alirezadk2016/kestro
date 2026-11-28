/*
 * A real Postgres behind the Neon driver, for the time clock's checks
 * (28 November 2026).
 *
 * Local test-process preload, like admin-fixture.cjs: never imported by the
 * application and never deployed. Where that fixture answers the panel's
 * queries from synthetic rows, this one runs them. The time clock's rules
 * live in its SQL as much as in its code — the conditional insert that stops
 * a double clock-in, the lockout counter, the overlap test for leave — and a
 * fixture that pattern-matched queries would test none of it.
 *
 * PGlite is Postgres compiled to WebAssembly, in this process, in memory.
 * The Neon driver speaks HTTP: it posts {query, params} and expects every
 * value back as Postgres's own text, with each field's type OID, and then
 * parses the values itself. So PGlite is asked for text (an identity parser
 * per type) and its answer is passed on unchanged — the driver's parsing is
 * exercised as it is in production.
 *
 * Every other outbound request is refused, and the connection string must
 * name the .invalid fixture host, so this can never reach a real database.
 */
if (process.env.VERIFY_STAFF_FIXTURE !== "local-only") {
  throw new Error("The staff fixture preload is local-verification only");
}
const database = new URL(process.env.DATABASE_URL || "");
if (database.hostname !== "ep-test.kestro-staff.invalid" || database.username !== "fixture") {
  throw new Error("The staff fixture refuses a real database connection");
}

/* Text out for every type the clock uses: the driver parses, not PGlite. */
const TEXT_TYPES = [
  16, 18, 19, 20, 21, 23, 25, 26, 114, 700, 701, 1043, 1082, 1114, 1184, 1700, 2950, 3802,
];
const identity = Object.fromEntries(TEXT_TYPES.map((oid) => [oid, (value) => value]));

const ready = import("@electric-sql/pglite").then(async ({ PGlite }) => {
  const db = await PGlite.create();
  await db.exec("SET TIME ZONE 'UTC'");
  return db;
});

/* One query at a time, as one connection would run them. */
let queue = Promise.resolve();
function run(task) {
  const next = queue.then(task, task);
  queue = next.catch(() => undefined);
  return next;
}

async function query({ query, params = [] }) {
  const db = await ready;
  const result = await db.query(query, params, { rowMode: "array", parsers: identity });
  return {
    fields: result.fields.map((field) => ({ name: field.name, dataTypeID: field.dataTypeID })),
    rows: result.rows.map((row) => row.map((value) => (value === null ? null : String(value)))),
    rowCount: result.affectedRows ?? result.rows.length,
    command: query.trim().split(/\s+/)[0].toUpperCase(),
    rowAsArray: true,
  };
}

function failure(error) {
  return Response.json(
    { message: error.message, code: error.code || "XX000", severity: "ERROR" },
    { status: 400 },
  );
}

const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  if (
    url.hostname === "ep-test.kestro-staff.invalid" ||
    url.hostname === "api.kestro-staff.invalid"
  ) {
    const body = JSON.parse(await new Request(input, init).text());
    return run(async () => {
      try {
        if (body.queries) {
          const db = await ready;
          await db.exec("BEGIN");
          try {
            const results = [];
            for (const item of body.queries) results.push(await query(item));
            await db.exec("COMMIT");
            return Response.json({ results });
          } catch (error) {
            await db.exec("ROLLBACK");
            throw error;
          }
        }
        return Response.json(await query(body));
      } catch (error) {
        return failure(error);
      }
    });
  }
  if (["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) return originalFetch(input, init);
  throw new Error(`Staff fixture blocked outbound network to ${url.hostname}`);
};
