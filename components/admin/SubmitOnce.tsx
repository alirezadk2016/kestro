"use client";

import { useEffect } from "react";

/*
 * One submit per tap, on every form in the panel (14 December 2026). The
 * staff forms post to a route and wait for the redirect; a second tap
 * while the first was on its way approved a leave twice or added the same
 * registration twice. The button that sent the form is disabled once the
 * browser has built the form's data (a disabled submitter would drop its
 * own name and value), marked busy, and given back on a return from the
 * back-forward cache. A form that handles its own submit in JavaScript
 * has called preventDefault by then and is left alone, and so is a GET
 * form or a download (data-submit-again).
 */
export default function SubmitOnce() {
  useEffect(() => {
    const busy = new Set<HTMLButtonElement | HTMLInputElement>();
    const onSubmit = (event: SubmitEvent) => {
      const form = event.target;
      // A GET form only navigates, and a download leaves the page where it
      // is: neither may lock its button.
      if (
        !(form instanceof HTMLFormElement) ||
        form.method.toLowerCase() !== "post" ||
        form.hasAttribute("data-submit-again") ||
        form.target
      )
        return;
      const submitter = event.submitter;
      if (!(submitter instanceof HTMLButtonElement || submitter instanceof HTMLInputElement))
        return;
      window.setTimeout(() => {
        if (event.defaultPrevented) return;
        submitter.disabled = true;
        submitter.setAttribute("aria-busy", "true");
        form.setAttribute("aria-busy", "true");
        busy.add(submitter);
      }, 0);
    };
    const release = () => {
      for (const button of busy) {
        button.disabled = false;
        button.removeAttribute("aria-busy");
        button.form?.removeAttribute("aria-busy");
      }
      busy.clear();
    };
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) release();
    };
    document.addEventListener("submit", onSubmit);
    window.addEventListener("pageshow", onShow);
    return () => {
      document.removeEventListener("submit", onSubmit);
      window.removeEventListener("pageshow", onShow);
    };
  }, []);
  return null;
}
