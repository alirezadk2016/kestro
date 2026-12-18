import { COMMON } from "@/lib/panel-i18n/common";
import { makeT, type PanelLang } from "@/lib/panel-i18n";

import Confirm from "./Confirm";
import { INPUT, PRIMARY_BUTTON } from "./tokens";

/*
 * Approve or reject a request (13 December 2026). Approving takes an
 * optional message; rejecting is a step of its own and asks why, since the
 * employee reads the answer. The fields had only a placeholder for a label,
 * "Afvis" sat beside "Godkend" as an equal, and a rejection could be sent
 * with nothing said. Used in the requests view and on an employee's page.
 */
export default function Decide({
  action,
  fields,
  id,
  lang = "da",
}: {
  action: string;
  fields: Record<string, string>;
  /** Unique on the page, for the fields' ids. */
  id: string;
  /** The staff section's language (lib/panel-i18n); Danish elsewhere. */
  lang?: PanelLang;
}) {
  const t = makeT(lang, COMMON);
  return (
    <div className="mt-3 flex flex-wrap items-end gap-2" data-decide={id}>
      <form
        method="post"
        action={action}
        className="grid min-w-0 flex-1 basis-full grid-cols-[minmax(0,1fr)_auto] items-end gap-2 sm:basis-72"
      >
        {Object.entries(fields).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <div className="min-w-0">
          <label htmlFor={`approve-${id}`} className="text-[13px] text-paper/75">
            {t("Besked med svaret (valgfri)")}
          </label>
          <input
            id={`approve-${id}`}
            name="note"
            maxLength={300}
            className={`${INPUT} mt-1 w-full`}
          />
        </div>
        <button name="op" value="approve" className={PRIMARY_BUTTON}>
          {t("Godkend")}
        </button>
      </form>
      <Confirm
        label={t("Afvis")}
        action={action}
        fields={{ ...fields, op: "reject" }}
        submitLabel={t("Afvis anmodningen")}
        align="right"
      >
        <label htmlFor={`reject-${id}`} className="block text-[13px] text-paper/75">
          {t("Hvorfor? Medarbejderen ser svaret.")}
        </label>
        <input
          id={`reject-${id}`}
          name="note"
          required
          minLength={3}
          maxLength={300}
          className={`${INPUT} w-full`}
        />
      </Confirm>
    </div>
  );
}
