/* The time clock's controls, in the site's button language (components/Button.tsx). */
const base =
  "inline-flex items-center justify-center gap-2 font-semibold tracking-tight transition duration-200 motion-safe:active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-2 focus-visible:ring-offset-brand-950 disabled:cursor-not-allowed disabled:opacity-60";

export const primaryButton = `${base} min-h-[52px] rounded-lg bg-brand-600 px-6 text-base text-white hover:bg-brand-500`;
export const secondaryButton = `${base} min-h-[52px] rounded-lg border border-white/15 bg-white/[0.04] px-6 text-base text-paper hover:border-white/35 hover:bg-white/[0.08]`;
export const smallButton = `${base} min-h-[44px] rounded-lg border border-white/15 bg-white/[0.04] px-4 text-sm text-paper hover:border-white/35 hover:bg-white/[0.08]`;
export const quietButton = `${base} min-h-[44px] text-sm text-brand-300 hover:text-paper`;
export const field =
  "block w-full min-h-[48px] rounded-lg border border-white/15 bg-brand-950/60 px-3 text-base text-paper placeholder:text-paper/65 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-400/40";
export const fieldLabel = "block text-sm font-semibold text-paper/85";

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
