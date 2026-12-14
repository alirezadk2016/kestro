"use client";

import { useEffect, useRef } from "react";

/*
 * The fixed week's suggested end times follow the days ticked (14 December
 * 2026): 30 hours over four ticked days proposed a fifth of the week each,
 * as if all five were worked. A tick recounts the end time of every ticked
 * day whose end the manager has not typed, from its start, the weekly
 * hours over the ticked days and the day's break. Without script the
 * server's first suggestion stands.
 */
export default function ScheduleSuggest({ weeklyMinutes }: { weeklyMinutes: number }) {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const form = marker.current?.closest("form");
    if (!form || weeklyMinutes <= 0) return;
    const typed = new Set<string>();
    const field = (name: string) => form.querySelector<HTMLInputElement>(`[name="${name}"]`);
    const minutes = (value: string) => {
      const match = value.match(/^(\d{2}):(\d{2})$/);
      return match ? Number(match[1]) * 60 + Number(match[2]) : null;
    };
    const clock = (value: number) =>
      `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
    const recount = () => {
      const days = [1, 2, 3, 4, 5, 6, 7].filter((day) => field(`d${day}`)?.checked);
      if (!days.length) return;
      const work = Math.round(weeklyMinutes / days.length / 15) * 15;
      for (const day of days) {
        const end = field(`d${day}_end`);
        const start = minutes(field(`d${day}_start`)?.value ?? "");
        if (!end || typed.has(end.name) || start === null) continue;
        const pause = Number(field(`d${day}_break`)?.value || 0);
        const finish = start + work + (Number.isFinite(pause) ? pause : 0);
        if (finish < 24 * 60) end.value = clock(finish);
      }
    };
    const onInput = (event: Event) => {
      const target = event.target as HTMLInputElement;
      if (/^d\d_end$/.test(target.name)) typed.add(target.name);
    };
    const onChange = (event: Event) => {
      const target = event.target as HTMLInputElement;
      if (/^d\d$/.test(target.name) || /^d\d_(start|break)$/.test(target.name)) recount();
    };
    form.addEventListener("input", onInput);
    form.addEventListener("change", onChange);
    return () => {
      form.removeEventListener("input", onInput);
      form.removeEventListener("change", onChange);
    };
  }, [weeklyMinutes]);
  return <span ref={marker} hidden />;
}
