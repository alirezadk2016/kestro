import { EYEBROW, INPUT } from "@/components/admin/tokens";

/** The profile fields, shared by "new employee" and an employee's own page. */
export default function StaffFields({
  today,
  values,
}: {
  today: string;
  values?: {
    name: string;
    email: string | null;
    title: string | null;
    country: string;
    weekly_minutes: number;
    started_on: string;
    ended_on: string | null;
  };
}) {
  const hours = values ? (values.weekly_minutes / 60).toString().replace(".", ",") : "37";
  return (
    <>
      <div>
        <label htmlFor="staff-name" className={EYEBROW}>
          Navn
        </label>
        <input
          id="staff-name"
          name="name"
          required
          maxLength={120}
          defaultValue={values?.name}
          className={`${INPUT} mt-1 block w-full`}
        />
      </div>
      <div>
        <label htmlFor="staff-title" className={EYEBROW}>
          Stilling (valgfri)
        </label>
        <input
          id="staff-title"
          name="title"
          maxLength={120}
          defaultValue={values?.title ?? ""}
          className={`${INPUT} mt-1 block w-full`}
        />
      </div>
      <div>
        <label htmlFor="staff-email" className={EYEBROW}>
          E-mail (valgfri)
        </label>
        <input
          id="staff-email"
          name="email"
          type="email"
          maxLength={200}
          defaultValue={values?.email ?? ""}
          className={`${INPUT} mt-1 block w-full`}
        />
      </div>
      <div>
        <label htmlFor="staff-country" className={EYEBROW}>
          Ansat i
        </label>
        <select
          id="staff-country"
          name="country"
          defaultValue={values?.country ?? "DK"}
          className={`${INPUT} mt-1 block w-full`}
        >
          <option value="DK">Danmark (danske helligdage)</option>
          <option value="NO">Norge (norske helligdage)</option>
        </select>
      </div>
      <div>
        <label htmlFor="staff-hours" className={EYEBROW}>
          Timer om ugen
        </label>
        <input
          id="staff-hours"
          name="hours"
          inputMode="decimal"
          required
          maxLength={8}
          defaultValue={hours}
          className={`${INPUT} mt-1 block w-full`}
        />
      </div>
      <div>
        <label htmlFor="staff-started" className={EYEBROW}>
          Første arbejdsdag
        </label>
        <input
          id="staff-started"
          name="started"
          type="date"
          required
          defaultValue={values?.started_on ?? today}
          className={`${INPUT} mt-1 block w-full`}
        />
      </div>
      {values && (
        <div>
          <label htmlFor="staff-ended" className={EYEBROW}>
            Sidste arbejdsdag (valgfri)
          </label>
          <input
            id="staff-ended"
            name="ended"
            type="date"
            defaultValue={values.ended_on ?? ""}
            className={`${INPUT} mt-1 block w-full`}
          />
        </div>
      )}
    </>
  );
}
