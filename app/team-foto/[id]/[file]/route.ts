import { PHOTO_VERSION, TEAM_ID } from "@/lib/team-input";
import { publicTeamPhoto } from "@/lib/team-db";

/*
 * A team photograph from the panel (7 December 2026), by the address a page
 * printed: /team-foto/<id>/<version>.webp. The version is new with every
 * upload, so the answer never changes and is cached for a year.
 *
 * The bytes were drawn again by lib/team-photo.ts before they were stored,
 * so this only ever serves a WebP it made itself.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const notFound = () =>
  new Response("not found", {
    status: 404,
    headers: { "cache-control": "public, max-age=60", "x-content-type-options": "nosniff" },
  });

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; file: string }> },
) {
  const { id, file } = await params;
  const version = file.endsWith(".webp") ? file.slice(0, -5) : "";
  if (!TEAM_ID.test(id) || !PHOTO_VERSION.test(version)) return notFound();
  let data: Buffer | null = null;
  try {
    data = await publicTeamPhoto(id, version);
  } catch (error) {
    console.error("team photo: could not be read", error);
    return new Response("unavailable", { status: 503, headers: { "cache-control": "no-store" } });
  }
  if (!data) return notFound();
  return new Response(new Uint8Array(data), {
    headers: {
      "content-type": "image/webp",
      "content-length": String(data.length),
      /* s-maxage as well: Vercel's CDN keeps a function's answer only when
         told to, and without it every <img> in the panel read the database. */
      "cache-control": "public, max-age=31536000, s-maxage=31536000, immutable",
      "content-disposition": "inline",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
    },
  });
}
