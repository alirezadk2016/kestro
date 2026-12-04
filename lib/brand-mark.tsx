/*
 * The mark as a raster tile, for every file that has to stand in for it.
 *
 * The favicon, the 512px logo the Organization schema cites, and the app icons
 * a phone puts on its home screen are all the same three paths, flat white on
 * the brand blue. They were drawn separately in app/icon.tsx and
 * app/logo/route.tsx; with three more sizes for the installed app that would
 * have been five copies of one geometry, so it lives here once. Same path data
 * as components/Logo.tsx. ImageResponse renders SVG elements, so nothing is
 * re-traced and there is no binary in the repository that can fall out of step
 * with the mark the site uses.
 *
 * `mark` is the box the SVG is laid out in. The viewBox keeps the mark's own
 * proportions inside it, so a box a little taller than 114:100 is centred
 * rather than stretched — the favicon's 20×18 box was tuned by eye that way.
 */
export const BRAND_BLUE = "#1E40FF";

export function brandTile({
  mark,
  radius = 0,
}: {
  mark: { width: number; height: number };
  /** Corner radius in px; 0 for a full-bleed square that a phone masks itself. */
  radius?: number;
}) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: BRAND_BLUE,
        ...(radius ? { borderRadius: radius } : {}),
      }}
    >
      <svg width={mark.width} height={mark.height} viewBox="0 0 114 100" fill="#FFFFFF">
        <path d="M0 0 H34 V44 L22 100 H0 Z" />
        <path d="M36 52 L60 0 H114 L67 52 Z" />
        <path d="M67 52 L114 100 H56 L36 52 Z" opacity="0.72" />
      </svg>
    </div>
  );
}
