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
  useEffect(() => {
    const kind = document.getElementById("staff-employment") as HTMLSelectElement | null;
    const typed = document.getElementById("staff-hours") as HTMLInputElement | null;
    if (!kind || !typed) return;
    const read = () => {
      setEmployment(kind.value);
      const value = Number(typed.value.replace(",", "."));
      setHours(Number.isFinite(value) && typed.value.trim() ? value : null);
    };
    read();
    kind.addEventListener("change", read);
    typed.addEventListener("input", read);
    return () => {
      kind.removeEventListener("change", read);
      typed.removeEventListener("input", read);
    };
  }, []);
  const show = employment === "fuldtid" && hours !== null && hours > 0 && hours < 37;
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
