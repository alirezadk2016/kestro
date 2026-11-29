import { myData } from "@/lib/staff-db";
import { denied } from "@/lib/staff-request";
import { localDate } from "@/lib/staff-time";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * Everything the clock holds about the signed-in employee, as a file to
 * keep (29 November 2026): the right of access in data protection law, one
 * tap away instead of a letter to the manager. A GET a page on another site
 * can start but never read; the cookie is SameSite=Lax all the same.
 */
export async function GET() {
  try {
    const data = await myData();
    return new Response(JSON.stringify(data, null, 2), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="stempelur-mine-data-${localDate(new Date())}.json"`,
        "cache-control": "no-store",
        "x-robots-tag": "noindex, nofollow",
      },
    });
  } catch (error) {
    return denied(error);
  }
}
