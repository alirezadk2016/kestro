import { DEVIATION_LABEL, REASON_OTHER, REASON_TEXT } from "@/lib/staff-copy";
import type { Deviation, ReasonCode } from "@/lib/staff-time";

import type { T } from "./index";

/*
 * The staff app's labels in the panel's language. The Danish labels are the
 * keys (lib/panel-i18n/common.ts holds them), so these only compose.
 */

/** What the manager reads beside a clock event that left the plan, or null. */
export function reasonText(
  t: T,
  event: { deviation?: Deviation | null; reason?: ReasonCode | null; note?: string | null },
): string | null {
  if (!event.deviation) return null;
  const label = t(DEVIATION_LABEL.da[event.deviation]);
  if (!event.reason) return label;
  const words =
    event.reason === "other"
      ? event.note || t(REASON_OTHER.da.label)
      : t(REASON_TEXT.da[event.deviation][event.reason]);
  return `${label}: ${words}`;
}
