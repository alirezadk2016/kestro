"use client";

import { useEffect } from "react";

const KEY = "kestro-admin-scroll";

/*
 * After a form is sent, the page comes back where it was (13 December 2026):
 * every answer in the staff panel posts and reloads, and the reload jumped
 * to the section's top, a screen away from the next request. Only for the
 * same page, within fifteen seconds; nothing is kept beyond this tab.
 */
export default function KeepScroll() {
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as {
        path: string;
        y: number;
        at: number;
      } | null;
      sessionStorage.removeItem(KEY);
      /* A refusal is said at the top of the page: it is not scrolled away from. */
      const refused = new URLSearchParams(location.search).has("fejl");
      if (saved && !refused && saved.path === location.pathname && Date.now() - saved.at < 15_000) {
        requestAnimationFrame(() => window.scrollTo(0, saved.y));
      }
    } catch {
      /* storage blocked: the page opens at its anchor, as before */
    }
    const onSubmit = (event: SubmitEvent) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement) || form.method.toLowerCase() !== "post") return;
      try {
        sessionStorage.setItem(
          KEY,
          JSON.stringify({ path: location.pathname, y: window.scrollY, at: Date.now() }),
        );
      } catch {
        /* nothing to keep */
      }
    };
    document.addEventListener("submit", onSubmit);
    return () => document.removeEventListener("submit", onSubmit);
  }, []);
  return null;
}
