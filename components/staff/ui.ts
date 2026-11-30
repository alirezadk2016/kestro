/* The time clock's controls, light, in the staff app's own look (look.tsx). */
const base =
  "inline-flex items-center justify-center gap-2 font-semibold tracking-tight transition duration-200 motion-safe:active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:cursor-not-allowed disabled:opacity-60";

/* Pills, as a staff app's actions are (30 November 2026): the primary in
   Kestro blue, the secondary a pale blue, the small one white on the card. */
export const primaryButton = `${base} min-h-[52px] rounded-full bg-brand-600 px-7 text-base text-white shadow-[0_6px_16px_-8px_rgba(30,64,255,0.7)] hover:bg-brand-700`;
export const secondaryButton = `${base} min-h-[52px] rounded-full bg-brand-50 px-7 text-base text-brand-800 hover:bg-brand-100`;
export const smallButton = `${base} min-h-[44px] rounded-full bg-white px-4 text-sm text-ink-900 ring-1 ring-ink-200 hover:bg-ink-50 hover:ring-ink-300`;
export const quietButton = `${base} min-h-[44px] text-sm text-brand-700 hover:text-brand-900`;
export const field =
  "block w-full min-h-[50px] rounded-xl border border-ink-200 bg-white px-3.5 text-base text-ink-900 shadow-[0_1px_2px_rgba(11,20,38,0.04)] placeholder:text-ink-500 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15";
export const fieldLabel = "block text-sm font-semibold text-ink-700";

/** POST JSON to the clock's own endpoints. */
export async function post(
  path: string,
  body: unknown,
): Promise<{ status: number; data: Record<string, unknown> }> {
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: response.status, data };
  } catch {
    return { status: 0, data: { ok: false, reason: "network" } };
  }
}
