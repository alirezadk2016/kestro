import { EYEBROW, INPUT } from "@/components/admin/tokens";
import { EMPLOYMENT_LABEL } from "@/lib/staff-copy";
import type { Department, StaffMember } from "@/lib/staff-db";
import { EMPLOYMENTS, formatMinutes } from "@/lib/staff-time";

import EmploymentHint from "./EmploymentHint";

/*
 * The profile and contract fields, shared by "new employee" and an
 * employee's own page (28 November 2026). The weekly hours are typed only
 * while there is no fixed week; once there is, they follow from it and the
 * field says so instead of letting the two disagree.
 */
export default function StaffFields({
  today,
  departments,
  values,
}: {
  today: string;
  departments: Department[];
  values?: StaffMember;
}) {
  const hours = values ? (values.weekly_minutes / 60).toString().replace(".", ",") : "37";
  const field = (
    id: string,
    label: string,
    input: React.ReactNode,
    wide = false,
    help?: React.ReactNode,
  ) => (
    <div className={wide ? "sm:col-span-2" : ""}>
      <label htmlFor={id} className={EYEBROW}>
        {label}
      </label>
      <div className="mt-1">{input}</div>
      {help}
    </div>
  );
  return (
    <>
      {field(
        "staff-name",
        "Navn",
        <input
          id="staff-name"
          name="name"
          required
          maxLength={120}
          defaultValue={values?.name}
          autoComplete="off"
          className={`${INPUT} block w-full`}
        />,
      )}
      {field(
        "staff-title",
        "Stilling (valgfri)",
        <input
          id="staff-title"
          name="title"
          maxLength={120}
          defaultValue={values?.title ?? ""}
          className={`${INPUT} block w-full`}
        />,
      )}
      {field(
        "staff-department",
        "Afdeling",
        <select
          id="staff-department"
          name="department"
          defaultValue={values?.department_id ?? ""}
          className={`${INPUT} block w-full`}
        >
          <option value="">Ingen afdeling</option>
          {departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </select>,
        false,
        !values && departments.length > 0 ? (
          <p className="mt-1 text-[13px] text-paper/70">
            Vælg afdelingen, så dens ledere og vagtplan får medarbejderen med.
          </p>
        ) : null,
      )}
      {field(
        "staff-employment",
        "Ansættelse",
        <select
          id="staff-employment"
          name="employment"
          defaultValue={values?.employment ?? "fuldtid"}
          className={`${INPUT} block w-full`}
        >
          {EMPLOYMENTS.map((kind) => (
            <option key={kind} value={kind}>
              {EMPLOYMENT_LABEL.da[kind]}
              {kind === "timeloen" ? " (ingen normtid)" : ""}
            </option>
          ))}
        </select>,
      )}
      {field(
        "staff-email",
        "E-mail",
        <input
          id="staff-email"
          name="email"
          type="email"
          required
          maxLength={200}
          defaultValue={values?.email ?? ""}
          aria-describedby="staff-email-use"
          className={`${INPUT} block w-full`}
        />,
        false,
        <p id="staff-email-use" className="mt-1 text-[13px] text-paper/70">
          Påkrævet. Invitationen og koden til en glemt PIN-kode går kun hertil.
        </p>,
      )}
      {field(
        "staff-phone",
        "Telefon (valgfri)",
        <input
          id="staff-phone"
          name="phone"
          type="tel"
          maxLength={20}
          defaultValue={values?.phone ?? ""}
          className={`${INPUT} block w-full`}
        />,
      )}
      {field(
        "staff-emergency-name",
        "Pårørende (valgfri)",
        <input
          id="staff-emergency-name"
          name="emergency_name"
          maxLength={120}
          autoComplete="off"
          defaultValue={values?.emergency_name ?? ""}
          className={`${INPUT} block w-full`}
        />,
      )}
      {field(
        "staff-emergency-phone",
        "Pårørendes telefon (valgfri)",
        <input
          id="staff-emergency-phone"
          name="emergency_phone"
          type="tel"
          maxLength={20}
          autoComplete="off"
          defaultValue={values?.emergency_phone ?? ""}
          className={`${INPUT} block w-full`}
        />,
      )}
      {field(
        "staff-country",
        "Ansat i",
        <select
          id="staff-country"
          name="country"
          defaultValue={values?.country ?? "DK"}
          className={`${INPUT} block w-full`}
        >
          <option value="DK">Danmark (danske helligdage)</option>
          <option value="NO">Norge (norske helligdage)</option>
        </select>,
      )}
      {values?.schedule ? (
        <div>
          <p className={EYEBROW}>Timer om ugen</p>
          <p className="mt-1 flex min-h-11 items-center text-sm text-paper/85">
            {formatMinutes(values.weekly_minutes)} efter den faste arbejdstid
          </p>
          <input type="hidden" name="hours" value={hours} />
        </div>
      ) : (
        field(
          "staff-hours",
          "Timer om ugen",
          <input
            id="staff-hours"
            name="hours"
            inputMode="decimal"
            required
            maxLength={8}
            defaultValue={hours}
            className={`${INPUT} block w-full`}
          />,
        )
      )}
      <EmploymentHint />
      {field(
        "staff-rate",
        "Timeløn i kr. (valgfri)",
        <input
          id="staff-rate"
          name="rate"
          inputMode="decimal"
          maxLength={12}
          defaultValue={
            values?.hourly_rate_ore
              ? (values.hourly_rate_ore / 100).toFixed(2).replace(".", ",")
              : ""
          }
          placeholder="fx 165,00"
          className={`${INPUT} block w-full placeholder:text-paper/65`}
        />,
      )}
      {field(
        "staff-started",
        "Første arbejdsdag",
        <input
          id="staff-started"
          name="started"
          type="date"
          required
          defaultValue={values?.started_on ?? today}
          className={`${INPUT} block w-full`}
        />,
      )}
      {values &&
        field(
          "staff-ended",
          "Sidste arbejdsdag (valgfri)",
          <input
            id="staff-ended"
            name="ended"
            type="date"
            defaultValue={values.ended_on ?? ""}
            className={`${INPUT} block w-full`}
          />,
        )}
    </>
  );
}
