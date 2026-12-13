"use client";

import { useEffect, useRef } from "react";

/*
 * A filter applies when it is chosen (13 December 2026): the staff list's
 * selects needed a separate "Vis" press, a step a phone made a whole row of.
 * Placed inside the <form>; it marks the form `data-auto` so the submit
 * button can step aside, and submits when a <select> changes. Without script
 * the button stays and the form works as before.
 */
export default function AutoSubmit() {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const form = marker.current?.closest("form");
    if (!form) return;
    form.dataset.auto = "";
    const onChange = (event: Event) => {
      if (event.target instanceof HTMLSelectElement) form.requestSubmit();
    };
    form.addEventListener("change", onChange);
    return () => {
      form.removeEventListener("change", onChange);
      delete form.dataset.auto;
    };
  }, []);
  return <span ref={marker} hidden />;
}
