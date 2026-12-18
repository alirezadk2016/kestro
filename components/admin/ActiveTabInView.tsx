"use client";

import { useEffect, useRef } from "react";

/*
 * Keeps the open view's tab in sight on a phone (18 December 2026). The
 * staff page's tabs are one row that scrolls sideways; opened on a view far
 * along it (Afdelinger, Løn-eksport), the row started at its beginning and
 * the open tab was off the screen, in Danish as in Persian. The row is
 * scrolled by the tab's distance from its middle, measured on the screen,
 * which is the same sum right to left as left to right.
 */
export default function ActiveTabInView({ active }: { active: string }) {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const strip = marker.current?.parentElement;
    const tab = strip?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!strip || !tab || strip.scrollWidth <= strip.clientWidth) return;
    const row = strip.getBoundingClientRect();
    const box = tab.getBoundingClientRect();
    /* Already clear of the faded edge on either side: leave it. */
    if (box.left >= row.left + 28 && box.right <= row.right - 28) return;
    strip.scrollBy({ left: box.left + box.width / 2 - (row.left + row.width / 2) });
  }, [active]);
  return <span ref={marker} hidden />;
}
