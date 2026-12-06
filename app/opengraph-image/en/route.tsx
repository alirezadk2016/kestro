import { ogCard } from "@/lib/og-card";

/* The English share card, for every page under /en. */
export const dynamic = "force-static";

export function GET() {
  return ogCard("en");
}
