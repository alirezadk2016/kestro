import { EYEBROW, INPUT, PRIMARY_BUTTON } from "@/components/admin/tokens";
import type { T } from "@/lib/panel-i18n";
import { LEADER_RIGHTS, RIGHT_COPY, type LeaderRights } from "@/lib/staff-rights";

/** One leader's departments and rights, new or changed: a plain form, no script. */
export function LeaderForm({
  t,
  id,
  departments,
  people,
  chosen,
  rights,
  person,
}: {
  t: T;
  id: string;
  departments: { id: string; name: string }[];
  people: { id: string; name: string }[];
  chosen: string[];
  rights: LeaderRights;
  /** The leader being changed; null for a new one, chosen in the form. */
  person: string | null;
}) {
  return (
    <form method="post" action="/api/admin/medarbejdere/leader" className="mt-4 space-y-4">
      <input type="hidden" name="op" value="save" />
      {person ? (
        <input type="hidden" name="staff" value={person} />
      ) : (
        <div>
          <label htmlFor={`${id}-staff`} className={EYEBROW}>
            {t("Medarbejder")}
          </label>
          <select
            id={`${id}-staff`}
            name="staff"
            required
            defaultValue=""
            className={`${INPUT} mt-1 block w-full sm:max-w-sm`}
          >
            <option value="" disabled>
              {t("Vælg en medarbejder")}
            </option>
            {people.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <fieldset>
        <legend className={EYEBROW}>{t("Leder af")}</legend>
        <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
          {departments.map((department) => (
            <label
              key={department.id}
              className="inline-flex min-h-[44px] items-center gap-2 text-sm"
            >
              <input
                type="checkbox"
                name="department"
                value={department.id}
                defaultChecked={chosen.includes(department.id)}
                className="check"
              />
              {department.name}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className={EYEBROW}>{t("Må")}</legend>
        <ul className="mt-1 grid gap-1 sm:grid-cols-2">
          {LEADER_RIGHTS.map((right) => (
            <li key={right}>
              <label className="flex min-h-[44px] items-start gap-3 rounded-lg px-2 py-2 text-sm hover:bg-white/[0.03]">
                <input
                  type="checkbox"
                  name={`right_${right}`}
                  defaultChecked={rights[right]}
                  className="check mt-0.5"
                />
                <span>
                  <span className="block font-medium text-paper">{t(RIGHT_COPY[right].label)}</span>
                  <span className="block text-paper/75">{t(RIGHT_COPY[right].detail)}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <button className={PRIMARY_BUTTON}>{person ? t("Gem ændringerne") : t("Gør til leder")}</button>
    </form>
  );
}
