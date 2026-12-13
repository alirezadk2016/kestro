"use client";

import { useEffect, useState } from "react";

/*
 * Unticking "Aktiv" on an active employee is a leaving (13 December 2026):
 * saved with the profile it signed every phone out, closed the clock and
 * ended a leader's role for good, on the same button as a typo fixed in a
 * phone number. It now asks for its own tick, shown only while "Aktiv" is
 * off; the server refuses the save without it.
 */
export default function LeaveConfirm({
  name,
  leads,
  coming,
}: {
  name: string;
  leads: boolean;
  /** Planned shifts after today: they become open shifts in the department. */
  coming: number;
}) {
  const [off, setOff] = useState(false);
  useEffect(() => {
    const box = document.getElementById("staff-active") as HTMLInputElement | null;
    if (!box) return;
    const read = () => setOff(!box.checked);
    read();
    box.addEventListener("change", read);
    return () => box.removeEventListener("change", read);
  }, []);
  if (!off) return null;
  return (
    <label className="flex items-start gap-2 rounded-lg bg-amber-300/10 p-3 text-sm text-amber-100 ring-1 ring-amber-300/30 sm:col-span-2">
      <input
        type="checkbox"
        name="leave_confirm"
        value="on"
        required
        className="check mt-0.5"
        data-leave-confirm
      />
      <span>
        {name} er fratrådt: alle telefoner logges ud, og stemplingen lukkes
        {leads ? ", og rollen som leder ophører for altid" : ""}.
        {coming > 0 &&
          ` ${coming === 1 ? "Den planlagte vagt" : `De ${coming} planlagte vagter`} efter i dag ${coming === 1 ? "bliver en ledig vagt" : "bliver ledige vagter"} i afdelingen.`}
      </span>
    </label>
  );
}
