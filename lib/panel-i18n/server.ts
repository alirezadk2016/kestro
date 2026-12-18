import { cookies } from "next/headers";

import { type Dict, makeT, PANEL_LANG_COOKIE, panelLang, type T } from "./index";

/** The language the manager chose for the staff section, from its cookie. */
export async function panelLangFromCookie() {
  return panelLang((await cookies()).get(PANEL_LANG_COOKIE)?.value);
}

/** A translator in the chosen language over the given tables. */
export async function panelT(...dicts: Dict[]): Promise<T> {
  return makeT(await panelLangFromCookie(), ...dicts);
}
