import type { ReactNode } from "react";

import { vazirmatn } from "@/components/admin/panel-font";
import type { T } from "@/lib/panel-i18n";

/*
 * The staff section in the manager's language (18 December 2026). The page
 * gets its own lang and direction, so a screen reader speaks Persian as
 * Persian and the browser lays it out right to left; the panel's frame
 * around it follows the same choice while the section is open (AdminFrame).
 *
 * Letter-spacing is cancelled inside: tracking pulls joined Persian letters
 * apart.
 */
export default function PanelFrame({ t, children }: { t: T; children: ReactNode }) {
  return (
    <div
      lang={t.lang}
      dir={t.dir}
      data-panel-lang={t.lang}
      className={
        t.lang === "fa"
          ? `${vazirmatn.variable} font-sans leading-[1.75] [&_*]:!tracking-normal`
          : undefined
      }
    >
      {children}
    </div>
  );
}
