"use client";

import { useEffect, useState } from "react";

import { makeT, type PanelLang } from "@/lib/panel-i18n";
import { FORMS } from "@/lib/panel-i18n/forms";

/* Hours as a Persian or Arabic number pad types them: Latin digits, a comma. */
const latin = (value: string) =>
  value
    .replace(/[\u06F0-\u06F9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/\u066B/g, ",");

/*
 * "Fuldtid" with fewer than 37 hours is said at once (13 December 2026): an
 * employee of 20 hours a week was saved as full time and nothing noticed.
 * A notice with one tap to set part time, never a refusal: the manager
 * knows the contract.
 */
export default function EmploymentHint({ lang = "da" }: { lang?: PanelLang }) {
  const t = makeT(lang, FORMS);
  const [hours, setHours] = useState<number | null>(null);
  const [employment, setEmployment] = useState("");
  const [switched, setSwitched] = useState(false);
  useEffect(() => {
    const kind = document.getElementById("staff-employment") as HTMLSelectElement | null;
    const typed = document.getElementById("staff-hours") as HTMLInputElement | null;
    if (!kind || !typed) return;
    const read = () => {
      setEmployment(kind.value);
      const value = Number(latin(typed.value).replace(",", "."));
      setHours(Number.isFinite(value) && typed.value.trim() ? value : null);
    };
    /* Hours under 37 typed against "Fuldtid" set part time by themselves
       when the field is left (14 December 2026): the notice alone let a
       20-hour employee be saved as full time. The manager can set it back. */
    const settle = () => {
      const value = Number(latin(typed.value).replace(",", "."));
      if (kind.value === "fuldtid" && Number.isFinite(value) && value > 0 && value < 37) {
        kind.value = "deltid";
        kind.dispatchEvent(new Event("change", { bubbles: true }));
        setSwitched(true);
      }
    };
    read();
    kind.addEventListener("change", read);
    typed.addEventListener("input", read);
    typed.addEventListener("change", settle);
    return () => {
      kind.removeEventListener("change", read);
      typed.removeEventListener("input", read);
      typed.removeEventListener("change", settle);
    };
  }, []);
  const show = employment === "fuldtid" && hours !== null && hours > 0 && hours < 37;
  if (switched && !show && employment === "deltid")
    return (
      <p aria-live="polite" className="text-[13px] leading-5 text-paper/80 sm:col-span-2" data-employment-hint="switched">
        {t("Sat til deltid, fordi {hours} timer om ugen er under fuld tid. Vælg fuldtid igen, hvis kontrakten siger det.", {
          hours: t.num(hours ?? 0),
        })}
      </p>
    );
  return (
    <p
      aria-live="polite"
      className={`text-[13px] leading-5 text-amber-200 sm:col-span-2 ${show ? "" : "hidden"}`}
      data-employment-hint={show ? "yes" : "no"}
    >
      {t("Fuldtid er {full} timer om ugen; {hours} timer er deltid.", {
        full: 37,
        hours: t.num(hours ?? 0),
      })}{" "}
      <button
        type="button"
        className="inline-flex min-h-11 items-center font-semibold underline hover:text-paper"
        onClick={() => {
          const kind = document.getElementById("staff-employment") as HTMLSelectElement | null;
          if (!kind) return;
          kind.value = "deltid";
          kind.dispatchEvent(new Event("change", { bubbles: true }));
        }}
      >
        {t("Skift til deltid")}
      </button>
    </p>
  );
}
