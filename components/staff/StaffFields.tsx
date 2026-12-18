import { EYEBROW, INPUT } from "@/components/admin/tokens";
import type { T } from "@/lib/panel-i18n";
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
  t,
  today,
  departments,
  values,
}: {
  /** A translator over the FORMS table (lib/panel-i18n/forms.ts). */
  t: T;
  today: string;
  departments: Department[];
  values?: StaffMember;
}) {
  const hours = t.input(values ? (values.weekly_minutes / 60).toString() : "37");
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
        t("Navn"),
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
        t("Stilling (valgfri)"),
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
        t("Afdeling"),
        <select
          id="staff-department"
          name="department"
          defaultValue={values?.department_id ?? ""}
          className={`${INPUT} block w-full`}
        >
          <option value="">{t("Ingen afdeling")}</option>
          {departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </select>,
        false,
        !values && departments.length > 0 ? (
          <p className="mt-1 text-[13px] text-paper/70">
            {t("Vælg afdelingen, så dens ledere og vagtplan får medarbejderen med.")}
          </p>
        ) : null,
      )}
      {field(
        "staff-employment",
        t("Ansættelse"),
        <select
          id="staff-employment"
          name="employment"
          defaultValue={values?.employment ?? "fuldtid"}
          className={`${INPUT} block w-full`}
        >
          {EMPLOYMENTS.map((kind) => (
            <option key={kind} value={kind}>
              {t(EMPLOYMENT_LABEL.da[kind])}
              {kind === "timeloen" ? ` ${t("(ingen normtid)")}` : ""}
            </option>
          ))}
        </select>,
      )}
      {field(
        "staff-email",
        t("E-mail"),
        <input
          id="staff-email"
          name="email"
          type="email"
          required
          maxLength={200}
          defaultValue={values?.email ?? ""}
          aria-describedby="staff-email-use"
          dir="ltr"
          className={`${INPUT} block w-full text-start`}
        />,
        false,
        <p id="staff-email-use" className="mt-1 text-[13px] text-paper/70">
          {t("Påkrævet. Invitationen og koden til en glemt PIN-kode går kun hertil.")}
        </p>,
      )}
      {field(
        "staff-phone",
        t("Telefon (valgfri)"),
        <input
          id="staff-phone"
          name="phone"
          type="tel"
          maxLength={20}
          defaultValue={values?.phone ?? ""}
          dir="ltr"
          className={`${INPUT} block w-full text-start`}
        />,
      )}
      {field(
        "staff-emergency-name",
        t("Pårørende (valgfri)"),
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
        t("Pårørendes telefon (valgfri)"),
        <input
          id="staff-emergency-phone"
          name="emergency_phone"
          type="tel"
          maxLength={20}
          autoComplete="off"
          defaultValue={values?.emergency_phone ?? ""}
          dir="ltr"
          className={`${INPUT} block w-full text-start`}
        />,
      )}
      {field(
        "staff-country",
        t("Ansat i"),
        <select
          id="staff-country"
          name="country"
          defaultValue={values?.country ?? "DK"}
          className={`${INPUT} block w-full`}
        >
          <option value="DK">{t("Danmark (danske helligdage)")}</option>
          <option value="NO">{t("Norge (norske helligdage)")}</option>
        </select>,
      )}
      {values?.schedule ? (
        <div>
          <p className={EYEBROW}>{t("Timer om ugen")}</p>
          <p className="mt-1 flex min-h-11 items-center text-sm text-paper/85">
            {t("{time} efter den faste arbejdstid", { time: t.d(formatMinutes(values.weekly_minutes)) })}
          </p>
          <input type="hidden" name="hours" value={hours} />
        </div>
      ) : (
        field(
          "staff-hours",
          t("Timer om ugen"),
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
      <EmploymentHint lang={t.lang} />
      {field(
        "staff-rate",
        t("Timeløn i kr. (valgfri)"),
        <input
          id="staff-rate"
          name="rate"
          inputMode="decimal"
          maxLength={12}
          defaultValue={
            values?.hourly_rate_ore ? t.input((values.hourly_rate_ore / 100).toFixed(2)) : ""
          }
          placeholder={t("fx 165,00")}
          className={`${INPUT} block w-full placeholder:text-paper/65`}
        />,
      )}
      {field(
        "staff-started",
        t("Første arbejdsdag"),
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
          t("Sidste arbejdsdag (valgfri)"),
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
