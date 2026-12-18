import { BUTTON, INPUT } from "@/components/admin/tokens";
import type { T } from "@/lib/panel-i18n";
import { adminExportMonth } from "@/lib/staff-db";
import { formatMinutes, isIsoDate, summarize } from "@/lib/staff-time";

/** The month's sums per employee, as the summary file will have them (13 December 2026). */
export function ExportPreview({
  t,
  preview,
}: {
  t: T;
  preview: { month: string; data: Awaited<ReturnType<typeof adminExportMonth>> };
}) {
  const { month, data } = preview;
  const days = Array.from(
    { length: 31 },
    (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`,
  ).filter((day) => isIsoDate(day) && day.slice(0, 7) === month);
  const first = days[0];
  const last = days.at(-1) as string;
  const people = data.staff.filter(
    (person) => person.started_on <= last && (!person.ended_on || person.ended_on >= first),
  );
  return (
    <div className="mt-5 border-t border-white/10 pt-4" data-export-preview={month}>
      <h3 className="text-sm font-semibold">
        {t("Sådan ser {month} ud nu", { month: t.month(month) })}
      </h3>
      <form
        method="get"
        action="/admin/medarbejdere"
        className="mt-2 flex flex-wrap items-end gap-2"
      >
        <input type="hidden" name="vis" value="eksport" />
        <label htmlFor="preview-month" className="sr-only">
          {t("Måned at vise")}
        </label>
        <input
          id="preview-month"
          name="maaned"
          type="month"
          defaultValue={month}
          required
          className={INPUT}
        />
        <button className={BUTTON}>{t("Vis måned")}</button>
      </form>
      {people.length ? (
        <>
        <p className="mt-2 text-[13px] text-paper/75 sm:hidden">
          {t("Stryg til siden for alle kolonner")}
        </p>
        <div
          className="relative mt-2 overflow-x-auto [mask-image:linear-gradient(to_right,#000_calc(100%_-_24px),transparent)] rtl:[mask-image:linear-gradient(to_left,#000_calc(100%_-_24px),transparent)] sm:[mask-image:none] sm:rtl:[mask-image:none]"
          tabIndex={0}
          aria-label={t("Timer i {month}", { month: t.month(month) })}
        >
          {/* As wide as its figures, not the panel (14 December 2026): the
              numbers stood hundreds of pixels from the names on a desktop. */}
          <table className="w-full min-w-[520px] max-w-3xl text-sm">
            <thead>
              <tr className="text-start text-[13px] text-paper/70">
                <th scope="col" className="py-2 pe-3 font-medium">
                  {t("Medarbejder")}
                </th>
                <th scope="col" className="py-2 pe-3 text-end font-medium">
                  {t("Arbejdet")}
                </th>
                <th scope="col" className="py-2 pe-3 text-end font-medium">
                  {t("Normtid")}
                </th>
                <th scope="col" className="py-2 text-end font-medium">
                  +/−
                </th>
              </tr>
            </thead>
            <tbody>
              {people.map((person) => {
                const sum = summarize(
                  first,
                  last,
                  data.events.filter((event) => event.staff_id === person.id),
                  data.absences.filter((item) => item.staff_id === person.id),
                  person,
                );
                return (
                  <tr key={person.id} className="border-t border-white/10">
                    <td className="py-2 pe-3">{person.name}</td>
                    <td className="py-2 pe-3 text-end tabular-nums">
                      {t.d(formatMinutes(sum.workedMinutes))}
                    </td>
                    <td className="py-2 pe-3 text-end tabular-nums">
                      {person.employment === "timeloen" ? "–" : t.d(formatMinutes(sum.owedMinutes))}
                    </td>
                    <td
                      className={`py-2 text-end tabular-nums ${sum.balanceMinutes < 0 ? "text-amber-300" : ""}`}
                    >
                      {person.employment === "timeloen"
                        ? "–"
                        : t.d(formatMinutes(sum.balanceMinutes, true))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
      ) : (
        <p className="mt-2 text-sm text-paper/75">{t("Ingen medarbejdere i måneden.")}</p>
      )}
    </div>
  );
}
