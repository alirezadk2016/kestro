"use client";

import { useFrameT } from "@/components/admin/AdminFrame";
import { BUTTON, CARD } from "@/components/admin/tokens";

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  /* In the frame's language, as the not-found screen is. */
  const t = useFrameT();
  return (
    <div role="alert" className={`${CARD} p-6`}>
      <h1 className="font-display text-2xl font-bold">{t("Arbejdsrummet kunne ikke åbnes")}</h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-paper/75">
        {t(
          "Prøv at hente siden igen. En afbrudt visning betyder ikke, at en besked eller handling er blevet gemt.",
        )}
      </p>
      <button type="button" onClick={reset} className={`${BUTTON} mt-5`}>
        {t("Prøv igen")}
      </button>
    </div>
  );
}
