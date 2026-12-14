"use client";

import { useEffect, useState } from "react";

/*
 * "Fuldtid" with fewer than 37 hours is said at once (13 December 2026): an
 * employee of 20 hours a week was saved as full time and nothing noticed.
 * A notice with one tap to set part time, never a refusal: the manager
 * knows the contract.
 */
export default function EmploymentHint() {
  const [hours, setHours] = useState<number | null>(null);
  const [employment, setEmployment] = useState("");
  const [switched, setSwitched] = useState(false);
  useEffect(() => {
    const kind = document.getElementById("staff-employment") as HTMLSelectElement | null;
    const typed = document.getElementById("staff-hours") as HTMLInputElement | null;
    if (!kind || !typed) return;
    const read = () => {
      setEmployment(kind.value);
      const value = Number(typed.value.replace(",", "."));
      setHours(Number.isFinite(value) && typed.value.trim() ? value : null);
    };
    /* Hours under 37 typed against "Fuldtid" set part time by themselves
       when the field is left (14 December 2026): the notice alone let a
       20-hour employee be saved as full time. The manager can set it back. */
    const settle = () => {
      const value = Number(typed.value.replace(",", "."));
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
        Sat til deltid, fordi {hours?.toLocaleString("da-DK")} timer om ugen er under fuld tid. Vælg
        fuldtid igen, hvis kontrakten siger det.
      </p>
    );
  return (
    <p
      aria-live="polite"
      className={`text-[13px] leading-5 text-amber-200 sm:col-span-2 ${show ? "" : "hidden"}`}
      data-employment-hint={show ? "yes" : "no"}
    >
      Fuldtid er 37 timer om ugen; {hours?.toLocaleString("da-DK")} timer er deltid.{" "}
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
        Skift til deltid
      </button>
    </p>
  );
}
