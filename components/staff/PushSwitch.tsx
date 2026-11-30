"use client";

import { useEffect, useState } from "react";

import { STAFF_COPY, type StaffLang } from "@/lib/staff-copy";
import { post, primaryButton, quietButton, smallButton } from "./ui";

type State = "loading" | "unsupported" | "install" | "denied" | "off" | "on";

const WORKER = "/medarbejder-push.js";
const SCOPE = "/medarbejder";

const toBytes = (value: string) => {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
};
const toBase64Url = (buffer: ArrayBuffer | null) =>
  buffer
    ? btoa(String.fromCharCode(...new Uint8Array(buffer)))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "")
    : "";

/** Waits for a newly registered worker to be active: a push subscription needs one. */
async function active(registration: ServiceWorkerRegistration): Promise<void> {
  const worker = registration.installing ?? registration.waiting;
  if (!worker || registration.active) return;
  await new Promise<void>((resolve) => {
    worker.addEventListener("statechange", () => {
      if (worker.state === "activated") resolve();
    });
  });
}

/** This phone's subscription, if it was made with the server's current key. */
async function current(publicKey: string): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration(SCOPE);
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return null;
  if (toBase64Url(subscription.options.applicationServerKey) !== publicKey) {
    await subscription.unsubscribe().catch(() => false);
    return null;
  }
  return subscription;
}

/** Forgets this phone's subscription here and on the server: before signing out. */
export async function dropPush(): Promise<void> {
  try {
    if (!("serviceWorker" in navigator)) return;
    const registration = await navigator.serviceWorker.getRegistration(SCOPE);
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return;
    await post("/api/medarbejder/push", { op: "unsubscribe", endpoint: subscription.endpoint });
    await subscription.unsubscribe();
  } catch {
    /* Signing out goes on regardless. */
  }
}

/*
 * Notices on this phone (30 November 2026): on, off and a test. On iPhone and
 * iPad a website can only notify from the installed app, so there it says
 * how to get there instead of showing a switch that cannot work.
 */
export default function PushSwitch({ lang, publicKey }: { lang: StaffLang; publicKey: string }) {
  const t = STAFF_COPY[lang];
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const supported =
        "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      const apple =
        /iPhone|iPad|iPod/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const installed =
        window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true;
      if (!supported) return setState(apple && !installed ? "install" : "unsupported");
      if (Notification.permission === "denied") return setState("denied");
      const subscription = await current(publicKey);
      if (!subscription) return setState("off");
      /* Keep the server's copy current: a new PIN on this phone, for one. */
      await post("/api/medarbejder/push", {
        op: "subscribe",
        subscription: subscription.toJSON(),
      });
      setState("on");
    })().catch(() => setState("unsupported"));
  }, [publicKey]);

  const problem = (reason: unknown) =>
    t.pushProblem[String(reason) as keyof typeof t.pushProblem] ?? t.pushProblem.error;

  async function turnOn() {
    setBusy(true);
    setNote(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const registration = await navigator.serviceWorker.register(WORKER, { scope: SCOPE });
      await active(registration);
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: toBytes(publicKey),
      });
      const { status, data } = await post("/api/medarbejder/push", {
        op: "subscribe",
        subscription: subscription.toJSON(),
      });
      if (status === 401) return window.location.reload();
      if (status !== 200) {
        await subscription.unsubscribe().catch(() => false);
        setNote(problem(data.reason));
        return;
      }
      setState("on");
    } catch {
      setNote(t.pushProblem.error);
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    setNote(null);
    await dropPush();
    setState("off");
    setBusy(false);
  }

  async function test() {
    setBusy(true);
    setNote(null);
    const { status, data } = await post("/api/medarbejder/push", { op: "test" });
    setBusy(false);
    if (status === 401) return window.location.reload();
    setNote(status === 200 ? t.pushTestSent : problem(data.reason));
  }

  return (
    <div data-push-state={state}>
      {state === "install" && <p className="text-sm text-paper/85">{t.pushInstall}</p>}
      {state === "unsupported" && <p className="text-sm text-paper/85">{t.pushUnsupported}</p>}
      {state === "denied" && <p className="text-sm text-paper/85">{t.pushDenied}</p>}
      {state === "off" && (
        <button
          type="button"
          disabled={busy}
          onClick={turnOn}
          className={primaryButton}
          data-push-on
        >
          {t.pushOn}
        </button>
      )}
      {state === "on" && (
        <>
          <p className="flex items-center gap-2 text-sm font-semibold text-paper">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            {t.pushIsOn}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={test}
              className={smallButton}
              data-push-test
            >
              {t.pushTest}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={turnOff}
              className={quietButton}
              data-push-off
            >
              {t.pushOff}
            </button>
          </div>
        </>
      )}
      <p aria-live="polite" className="mt-2 text-sm text-paper/85">
        {note}
      </p>
    </div>
  );
}
