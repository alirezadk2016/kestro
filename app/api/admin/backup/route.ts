import { NextResponse } from "next/server";

import { logAction } from "@/lib/admin-accounts";
import { adminOwner } from "@/lib/admin-auth";
import { fullBackup } from "@/lib/sales-db";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * The owner's full backup (14 December 2026): every table the panel keeps,
 * as one JSON file, without the sign-in secrets. Owner only, logged, and
 * never cached.
 */
export async function GET() {
  const actor = await adminOwner();
  if (!actor) return new NextResponse("forbidden", { status: 403 });
  const backup = await fullBackup();
  await logAction(actor, "backup:downloaded", `${backup.tables} tabeller, ${backup.rows} rækker`);
  const day = new Date().toISOString().slice(0, 10);
  return new NextResponse(backup.file, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="kestro-backup-${day}.json"`,
      "cache-control": "no-store, private",
      "x-content-type-options": "nosniff",
    },
  });
}
