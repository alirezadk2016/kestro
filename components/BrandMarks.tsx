/*
 * The makers of the machines Kestro sources, as their own marks (24
 * December 2026, the owner: the band under the hero had no picture and no
 * logo, as current sites have). Only the three brands the site carries a
 * model of (lib/models.ts: Lenovo, HP and Dell), in one colour, so they
 * read as a fact about the stock and not as a row of sponsors. They are
 * not customers and not partners: the footer says that Kestro is not
 * affiliated with them, and the label says "machines from".
 *
 * The paths are Simple Icons 16.41.0 (CC0 compilation; the marks are the
 * trademarks of Lenovo, HP Inc. and Dell Inc.), drawn from each maker's own
 * press or brand pages; docs/media-licenses.md has the record. Lenovo's
 * viewBox is cropped to its mark, a 3:1 box, so it can be sized beside the
 * two round ones by optical weight rather than by a 24px square.
 */
import type { Lang } from "@/lib/i18n";

const marks = [
  { name: "Lenovo", viewBox: "0 7.997 24 8.006", className: "h-[15px] w-[45px] sm:h-[18px] sm:w-[54px]", d: "M21.044 12.288c0 .5-.343.867-.815.867-.464 0-.827-.38-.827-.867 0-.51.343-.868.815-.868.464 0 .827.381.827.868zm-14.305-.92a.787.787 0 0 0-.651.307.991.991 0 0 0-.172.738l1.479-.614a.708.708 0 0 0-.656-.43zm6.963.052c-.472 0-.816.358-.816.868 0 .486.364.867.828.867.472 0 .815-.368.815-.867 0-.487-.363-.868-.827-.868zM24 7.997v8.006H0V7.997h24zM5.01 13.05H3.088V9.825H2.23v4.003h2.78v-.777zm1.137-.094l2.163-.897a1.667 1.667 0 0 0-.37-.86c-.284-.33-.704-.505-1.216-.505-.931 0-1.633.686-1.633 1.593 0 .93.704 1.593 1.726 1.593.572 0 1.158-.272 1.432-.589l-.535-.411c-.357.264-.56.326-.885.326-.292 0-.52-.09-.682-.25zm5.57-1.039c0-.709-.507-1.223-1.252-1.223a1.28 1.28 0 0 0-1.005.494v-.442h-.846v3.081h.846v-1.753c0-.316.245-.651.698-.651.35 0 .712.243.712.651v1.753h.847v-1.91zm3.647.37c0-.904-.725-1.593-1.65-1.593-.933 0-1.663.7-1.663 1.593 0 .903.726 1.592 1.651 1.592.932 0 1.662-.7 1.662-1.592zm2.066 1.54l1.268-3.081h-.967l-.765 2.099-.765-2.1h-.966l1.268 3.081h.927zm4.449-1.54c0-.904-.725-1.593-1.65-1.593-.932 0-1.662.7-1.662 1.593 0 .903.725 1.592 1.65 1.592.932 0 1.662-.7 1.662-1.592z" },
  { name: "HP", viewBox: "0 0 24 24", className: "h-8 w-8 sm:h-10 sm:w-10", d: "M12.0069 24h-.3572l2.459-6.7453h3.3796c.5907 0 1.2364-.4533 1.4424-1.0166l2.6652-7.3085c.4396-1.1952-.2473-2.1706-1.525-2.1706h-4.6983l-3.929 10.798-2.2255 6.127C3.929 22.434 0 17.6806 0 12.007 0 6.498 3.7092 1.8546 8.7647.4396L6.4705 6.759 2.6514 17.2547h2.5415L8.4488 8.339h1.9095l-3.2558 8.9158H9.644l3.0223-8.3251c.4396-1.1952-.2473-2.1706-1.525-2.1706h-2.143l2.459-6.7453C11.636 0 11.8145 0 11.9931 0 18.6285 0 24 5.3715 24 12.007c.0137 6.6216-5.3578 11.993-11.9931 11.993zM19.2742 8.325h-1.9096l-2.6789 7.336h1.9096l2.6789-7.336z" },
  { name: "Dell", viewBox: "0 0 24 24", className: "h-9 w-9 sm:h-11 sm:w-11", d: "M17.963 14.6V9.324h1.222v4.204h2.14v1.07h-3.362zm-9.784-3.288l2.98-2.292c.281.228.56.458.841.687l-2.827 2.14.611.535 2.827-2.216c.281.228.56.458.841.688a295.83 295.83 0 0 1-2.827 2.216l.61.536 2.83-2.295-.001-1.986h1.223v4.204h2.216v1.07h-3.362v-1.987c-.995.763-1.987 1.529-2.981 2.292l-2.981-2.292c-.144.729-.653 1.36-1.312 1.694-.285.147-.597.24-.915.276-.183.022-.367.017-.551.017H3.516V9.325H5.69a2.544 2.544 0 0 1 1.563.557c.454.36.778.872.927 1.43m-3.516-.917v3.21l.953-.001a1.377 1.377 0 0 0 1.036-.523 1.74 1.74 0 0 0 .182-1.889 1.494 1.494 0 0 0-.976-.766c-.166-.04-.338-.03-.507-.032h-.688zM11.82 0h.337a11.94 11.94 0 0 1 5.405 1.373 12.101 12.101 0 0 1 4.126 3.557A11.93 11.93 0 0 1 24 11.82v.36a11.963 11.963 0 0 1-3.236 8.033A11.967 11.967 0 0 1 12.182 24h-.361a11.993 11.993 0 0 1-4.145-.806 12.04 12.04 0 0 1-4.274-2.836A12.057 12.057 0 0 1 .576 15.67 12.006 12.006 0 0 1 0 12.181v-.361a11.924 11.924 0 0 1 1.992-6.396 12.211 12.211 0 0 1 4.71-4.172A11.875 11.875 0 0 1 11.82 0m-.153 1.23a10.724 10.724 0 0 0-6.43 2.375 10.78 10.78 0 0 0-3.319 4.573 10.858 10.858 0 0 0 .193 8.12 10.788 10.788 0 0 0 3.546 4.421 10.698 10.698 0 0 0 4.786 1.946c1.456.209 2.955.124 4.376-.26a10.756 10.756 0 0 0 5.075-3.062 10.742 10.742 0 0 0 2.686-5.28 10.915 10.915 0 0 0-.122-4.682 10.77 10.77 0 0 0-7.098-7.626 10.78 10.78 0 0 0-3.693-.525z" },
] as const;

const copy = {
  da: { from: "Maskiner fra" },
  en: { from: "Machines from" },
} satisfies Record<Lang, Record<string, string>>;

export default function BrandMarks({ lang, className = "" }: { lang: Lang; className?: string }) {
  return (
    <div className={`flex items-center gap-6 sm:gap-8 ${className}`}>
      <p id="brand-marks" className="text-sm text-paper/75">
        {copy[lang].from}
      </p>
      {/* One weight for three marks (round 40): Lenovo's solid box and HP's
          solid disc stood far heavier than Dell's outline at full ink, so
          the row read as three logos of three sizes. Each is now sized to
          the same optical mass and drawn in one quieter tone. */}
      <ul aria-labelledby="brand-marks" className="flex items-center gap-7 text-paper/70 sm:gap-10">
        {marks.map((mark) => (
          <li key={mark.name} className="flex items-center">
            <svg
              role="img"
              aria-label={mark.name}
              viewBox={mark.viewBox}
              className={mark.className}
              fill="currentColor"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d={mark.d} />
            </svg>
          </li>
        ))}
      </ul>
    </div>
  );
}
