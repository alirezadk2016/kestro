import { ogCard } from "@/lib/og-card";

/* The Danish share card; the English one is /opengraph-image/en. */
export const dynamic = "force-static";

export function GET() {
  return ogCard("da");
}
