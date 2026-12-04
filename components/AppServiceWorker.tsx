"use client";

import { useEffect } from "react";

/*
 * Registers public/sw.js, but only inside the installed app (28 November 2026).
 *
 * A worker stores copies of pages and pictures on the device. Somebody who
 * installed the site as an app has asked for a thing that opens without a
 * connection, and that is what the copies are for; somebody reading in a
 * browser tab has asked for nothing of the kind. So the test is how the page
 * is being shown: in its own window (display-mode standalone or one of its
 * relatives), or from an iPhone's home screen, which reports itself through
 * navigator.standalone. In a tab nothing registers and nothing is stored,
 * which is also what the privacy policy says.
 *
 * After the page has loaded, so registering never competes with the first
 * paint, and only in a production build: a worker in `next dev` would answer
 * hot reloads from yesterday's copy.
 */
const APP_WINDOW = [
  "(display-mode: standalone)",
  "(display-mode: fullscreen)",
  "(display-mode: minimal-ui)",
  "(display-mode: window-controls-overlay)",
].join(", ");

export default function AppServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    const installed =
      window.matchMedia(APP_WINDOW).matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!installed) return;

    const register = () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch(() => {
          /* No worker means no offline copy, and the app works as a tab does. */
        });
    };
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);

  return null;
}
