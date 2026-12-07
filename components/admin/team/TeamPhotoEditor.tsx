"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { BUTTON, PRIMARY_BUTTON } from "@/components/admin/tokens";
import { AlertIcon, CheckIcon } from "@/components/admin/icons";
import { ownMessage, PHOTO_OUTCOMES, TEAM_PHOTO } from "@/lib/team-input";

/*
 * A person's photograph in the panel (7 December 2026).
 *
 * The owner asked for the upload to be professional and without bugs. So:
 * pick a file or drop one, place the face in a square by dragging, pinching,
 * the wheel, the slider or the keys, see it at the two sizes the site uses,
 * and save. The browser draws the chosen square at 800px and sends that, so
 * a 12 MB photograph from a phone travels as 150 kB and is never refused for
 * its size; the server checks and draws it again all the same
 * (lib/team-photo.ts).
 *
 * Without JavaScript the same panel is a plain form that sends the file as
 * chosen, and the server squares it from the top.
 */

type Props = {
  id: string;
  name: string;
  photo: string | null;
  /** Told the new address (or none) as soon as the server has stored it. */
  onPhoto?: (photo: string | null) => void;
};

type Loaded = { url: string; width: number; height: number; image: HTMLImageElement };

type Status = { tone: "ok" | "error"; text: string } | null;

const MAX_ZOOM = 4;
/* A file larger than this is not a portrait, and decoding it could take the
   tab's memory with it. */
const MAX_SOURCE_BYTES = 40 * 1024 * 1024;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function monogram(name: string) {
  const parts = name.split(/\s+/).filter(Boolean);
  return (
    parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : name.slice(0, 2)
  ).toUpperCase();
}

/** The square as seen through a box of `side` pixels: where the image sits and how big. */
function placement(source: Loaded, zoom: number, cx: number, cy: number, side: number) {
  const scale = (side / Math.min(source.width, source.height)) * zoom;
  return {
    left: side / 2 - cx * scale,
    top: side / 2 - cy * scale,
    width: source.width * scale,
    height: source.height * scale,
  };
}

export default function TeamPhotoEditor({ id, name, photo, onPhoto }: Props) {
  const router = useRouter();
  const [enhanced, setEnhanced] = useState(false);
  const [source, setSource] = useState<Loaded | null>(null);
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [status, setStatus] = useState<Status>(null);
  const [dragging, setDragging] = useState(false);
  const [side, setSide] = useState(320);

  const input = useRef<HTMLInputElement>(null);
  const said = useRef<HTMLParagraphElement>(null);
  const [announce, setAnnounce] = useState(0);
  const viewport = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<number | null>(null);

  useEffect(() => setEnhanced(true), []);

  /* The object URL goes when the picture does. */
  useEffect(() => {
    if (!source) return;
    return () => URL.revokeObjectURL(source.url);
  }, [source]);

  /* The viewport is as wide as the column; the maths is in its pixels. */
  useEffect(() => {
    const box = viewport.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width);
      if (width > 0) setSide(width);
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [source]);

  /** Keeps the square inside the picture at any zoom. */
  const settle = useCallback(
    (x: number, y: number, z: number) => {
      if (!source) return { x, y };
      const half = Math.min(source.width, source.height) / z / 2;
      return {
        x: clamp(x, half, source.width - half),
        y: clamp(y, half, source.height - half),
      };
    },
    [source],
  );

  const zoomTo = useCallback(
    (next: number) => {
      const z = clamp(next, 1, MAX_ZOOM);
      setZoom(z);
      setCenter((current) => settle(current.x, current.y, z));
    },
    [settle],
  );

  /* Wheel zoom needs a listener that may prevent the page from scrolling. */
  useEffect(() => {
    const box = viewport.current;
    if (!box || !source) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      setZoom((current) => {
        const z = clamp(current * Math.exp(-event.deltaY * 0.0015), 1, MAX_ZOOM);
        setCenter((at) => settle(at.x, at.y, z));
        return z;
      });
    };
    box.addEventListener("wheel", wheel, { passive: false });
    return () => box.removeEventListener("wheel", wheel);
  }, [source, settle]);

  function reset(loaded: Loaded) {
    const half = Math.min(loaded.width, loaded.height) / 2;
    setZoom(1);
    /* A portrait starts with the square a quarter of the way down, where a
       face usually is; a landscape picture starts in the middle. */
    setCenter({
      x: loaded.width / 2,
      y:
        loaded.height > loaded.width ? half + (loaded.height - 2 * half) * 0.25 : loaded.height / 2,
    });
  }

  function open(file: File | undefined) {
    if (!file) return;
    setStatus(null);
    if (!file.type.startsWith("image/") && file.type !== "") {
      setStatus(PHOTO_OUTCOMES.type);
      return;
    }
    if (file.size > MAX_SOURCE_BYTES) {
      setStatus({
        tone: "error",
        text: "Filen er for stor til at åbne. Vælg et billede under 40 MB.",
      });
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      if (Math.min(image.naturalWidth, image.naturalHeight) < TEAM_PHOTO.minSide) {
        URL.revokeObjectURL(url);
        setStatus(PHOTO_OUTCOMES.small);
        return;
      }
      const loaded = { url, width: image.naturalWidth, height: image.naturalHeight, image };
      reset(loaded);
      setSource(loaded);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      setStatus({
        tone: "error",
        text: "Billedet kunne ikke åbnes. Brug JPEG, PNG eller WebP; et iPhone-billede (HEIC) kan gemmes som JPEG først.",
      });
    };
    image.src = url;
  }

  function cancel() {
    setSource(null);
    setStatus(null);
    if (input.current) input.current.value = "";
  }

  /* Dragging with one finger or the mouse, pinching with two. */
  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!source || busy) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    pinch.current = null;
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const previous = pointers.current.get(event.pointerId);
    if (!previous || !source) return;
    const now = { x: event.clientX, y: event.clientY };
    pointers.current.set(event.pointerId, now);
    if (pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.current) {
        const ratio = distance / pinch.current;
        setZoom((current) => {
          const z = clamp(current * ratio, 1, MAX_ZOOM);
          setCenter((at) => settle(at.x, at.y, z));
          return z;
        });
      }
      pinch.current = distance;
      return;
    }
    const scale = (side / Math.min(source.width, source.height)) * zoom;
    setCenter((at) =>
      settle(at.x - (now.x - previous.x) / scale, at.y - (now.y - previous.y) / scale, zoom),
    );
  }

  function onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
    pinch.current = null;
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!source) return;
    const scale = (side / Math.min(source.width, source.height)) * zoom;
    const step = (event.shiftKey ? 40 : 10) / scale;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    if (moves[event.key]) {
      event.preventDefault();
      const [dx, dy] = moves[event.key];
      setCenter((at) => settle(at.x + dx, at.y + dy, zoom));
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      zoomTo(zoom + 0.1);
    } else if (event.key === "-") {
      event.preventDefault();
      zoomTo(zoom - 0.1);
    } else if (event.key === "0") {
      event.preventDefault();
      reset(source);
    } else if (event.key === "Escape" && !busy) {
      event.preventDefault();
      cancel();
    }
  }

  /* The cropper is gone when a save ends, and with it the button the
     keyboard was on: the focus goes to the line that says what happened. */
  useEffect(() => {
    if (announce) said.current?.focus();
  }, [announce]);

  /** The chosen square, drawn at up to 800px, as a JPEG. */
  function render(): Promise<Blob | null> {
    if (!source) return Promise.resolve(null);
    const crop = Math.min(source.width, source.height) / zoom;
    const out = Math.round(clamp(crop, 320, TEAM_PHOTO.cropSide));
    const canvas = document.createElement("canvas");
    canvas.width = out;
    canvas.height = out;
    const context = canvas.getContext("2d");
    if (!context) return Promise.resolve(null);
    context.fillStyle = "#F3F4F6";
    context.fillRect(0, 0, out, out);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(
      source.image,
      center.x - crop / 2,
      center.y - crop / 2,
      crop,
      crop,
      0,
      0,
      out,
      out,
    );
    return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  }

  async function send(body: FormData, kind: "save" | "remove") {
    setBusy(kind);
    setStatus(null);
    try {
      const response = await fetch("/api/admin/team/photo", {
        method: "POST",
        body,
        headers: { accept: "application/json" },
        credentials: "same-origin",
      });
      const answer = (await response.json().catch(() => null)) as {
        outcome?: string;
        photo?: string | null;
      } | null;
      const outcome = ownMessage(PHOTO_OUTCOMES, answer?.outcome ?? "") ? answer!.outcome! : "db";
      setStatus(
        response.status === 403
          ? { tone: "error", text: "Du er logget ud. Log ind igen, og prøv så igen." }
          : PHOTO_OUTCOMES[outcome],
      );
      if (response.ok) {
        setSource(null);
        if (input.current) input.current.value = "";
        /* The address comes from the server's answer, not from a refresh of
           the page: a refresh fetched the new photograph and was, about one
           time in four, never applied, so the old one stayed on screen under
           "Billedet er gemt". The refresh still runs for the rest of the page. */
        onPhoto?.(kind === "remove" ? null : (answer?.photo ?? null));
        router.refresh();
      }
    } catch {
      setStatus({
        tone: "error",
        text: "Forbindelsen svigtede. Billedet er ikke gemt; prøv igen.",
      });
    } finally {
      setBusy(null);
      setAnnounce((count) => count + 1);
    }
  }

  async function save() {
    const blob = await render();
    if (!blob) {
      setStatus({ tone: "error", text: "Billedet kunne ikke tegnes i browseren. Prøv et andet." });
      return;
    }
    const body = new FormData();
    body.set("id", id);
    body.set("photo", blob, `${id}.jpg`);
    await send(body, "save");
  }

  async function remove() {
    const body = new FormData();
    body.set("id", id);
    body.set("remove", "1");
    await send(body, "remove");
  }

  const crop = source ? Math.round(Math.min(source.width, source.height) / zoom) : 0;
  const frame = source ? placement(source, zoom, center.x, center.y, side) : null;
  const previews = useMemo(
    () =>
      source
        ? [
            { size: 72, rounded: "rounded-xl", label: "Om os" },
            { size: 44, rounded: "rounded-full", label: "Kontaktfeltet" },
          ].map((item) => ({
            ...item,
            frame: placement(source, zoom, center.x, center.y, item.size),
          }))
        : [],
    [source, zoom, center],
  );

  const statusLine = status && (
    <p
      ref={said}
      tabIndex={-1}
      role={status.tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-2 rounded-md px-3 py-2.5 text-sm leading-6 ${
        status.tone === "error"
          ? "bg-red-400/[0.08] text-red-100"
          : "bg-emerald-400/[0.08] text-emerald-100"
      }`}
    >
      {status.tone === "error" ? (
        <AlertIcon className="mt-1 h-4 w-4 flex-none text-red-300" />
      ) : (
        <CheckIcon className="mt-1 h-4 w-4 flex-none text-emerald-300" />
      )}
      {status.text}
    </p>
  );

  if (source && frame) {
    return (
      <div className="space-y-4" role="group" aria-label="Beskær billedet">
        <div className="grid gap-5 sm:grid-cols-[minmax(0,360px)_minmax(0,1fr)] sm:items-start">
          <div>
            <div
              ref={viewport}
              tabIndex={0}
              role="application"
              aria-roledescription="billedudsnit"
              aria-label="Billedudsnit. Træk for at flytte billedet; piletasterne flytter, plus og minus zoomer, 0 nulstiller."
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onKeyDown={onKeyDown}
              className="relative aspect-square w-full cursor-grab touch-none select-none overflow-hidden rounded-xl bg-[#0b1220] ring-1 ring-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-300 active:cursor-grabbing"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={source.url}
                alt=""
                draggable={false}
                className="pointer-events-none absolute max-w-none"
                style={frame}
              />
              {/* The thirds, and the circle the small avatars are cut to. */}
              <svg
                aria-hidden="true"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <path
                  d="M33.33 0v100M66.67 0v100M0 33.33h100M0 66.67h100"
                  stroke="white"
                  strokeOpacity="0.22"
                  strokeWidth="0.3"
                  vectorEffect="non-scaling-stroke"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="49.5"
                  fill="none"
                  stroke="white"
                  strokeOpacity="0.55"
                  strokeDasharray="2 2"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </div>
            <label className="mt-4 block text-sm font-medium text-paper/80">
              <span className="flex items-center justify-between">
                Zoom
                <span className="tabular-nums text-paper/70">{Math.round(zoom * 100)} %</span>
              </span>
              <input
                type="range"
                min={1}
                max={MAX_ZOOM}
                step={0.01}
                value={zoom}
                onChange={(event) => zoomTo(Number(event.target.value))}
                className="mt-2 h-11 w-full cursor-pointer accent-brand-400"
              />
            </label>
          </div>

          <div className="space-y-4">
            <div>
              <p className="text-sm font-semibold text-paper">Sådan ser det ud på siden</p>
              <div className="mt-3 flex items-end gap-5 rounded-lg bg-ink-900 p-4">
                {previews.map((item) => (
                  <figure key={item.label} className="text-center">
                    <div
                      className={`relative overflow-hidden ring-1 ring-white/10 ${item.rounded}`}
                      style={{ width: item.size, height: item.size }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={source.url}
                        alt=""
                        draggable={false}
                        className="absolute max-w-none"
                        style={item.frame}
                      />
                    </div>
                    <figcaption className="mt-2 text-xs text-paper/70">{item.label}</figcaption>
                  </figure>
                ))}
              </div>
            </div>
            <p className="text-sm leading-6 text-paper/75">
              Træk billedet, så ansigtet sidder midt i cirklen med lidt luft over håret. Udsnittet
              er {crop} × {crop} pixel i originalen.
            </p>
            {crop < 320 && (
              <p className="flex items-start gap-2 text-sm leading-6 text-amber-200">
                <AlertIcon className="mt-1 h-4 w-4 flex-none text-amber-300" />
                Udsnittet er lille, så billedet kan blive uskarpt. Zoom ud, eller vælg et større
                billede.
              </p>
            )}
            {statusLine}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={save}
                disabled={busy !== null}
                className={PRIMARY_BUTTON}
              >
                {busy === "save" ? "Gemmer billedet …" : "Gem billede"}
              </button>
              <button
                type="button"
                onClick={() => reset(source)}
                disabled={busy !== null}
                className={BUTTON}
              >
                Nulstil
              </button>
              <button
                type="button"
                onClick={() => input.current?.click()}
                disabled={busy !== null}
                className={BUTTON}
              >
                Vælg et andet
              </button>
              <button type="button" onClick={cancel} disabled={busy !== null} className={BUTTON}>
                Annullér
              </button>
            </div>
          </div>
        </div>
        <input
          ref={input}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => open(event.target.files?.[0])}
        />
      </div>
    );
  }

  return (
    <div
      onDragOver={(event) => {
        if (!enhanced || busy) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        /* Leaving for one of the panel's own children is not leaving. */
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(event) => {
        if (!enhanced || busy) return;
        event.preventDefault();
        setDragging(false);
        open(event.dataTransfer.files?.[0]);
      }}
      className={`rounded-xl transition-colors ${dragging ? "bg-brand-400/10 ring-2 ring-brand-300" : ""}`}
    >
      <form
        action="/api/admin/team/photo"
        method="post"
        encType="multipart/form-data"
        className="flex flex-col gap-5 sm:flex-row sm:items-center"
      >
        <input type="hidden" name="id" value={id} />
        <div className="h-28 w-28 flex-none overflow-hidden rounded-xl bg-ink-900 ring-1 ring-white/10">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photo}
              alt={`Det nuværende billede af ${name}`}
              width={112}
              height={112}
              className="h-full w-full object-cover object-top"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-full w-full items-center justify-center bg-brand-50 font-display text-3xl font-extrabold text-brand-700"
            >
              {monogram(name)}
            </span>
          )}
        </div>
        <div className="min-w-0 space-y-3">
          <p className="text-sm leading-6 text-paper/75">
            {photo
              ? "Det billede, siden viser nu."
              : "Intet billede endnu; siden viser initialerne."}{" "}
            Et portræt med ansigtet tydeligt, JPEG, PNG eller WebP, mindst {TEAM_PHOTO.minSide}{" "}
            pixel på den korte led.
            {enhanced && (
              <span className="hidden [@media(pointer:fine)]:inline">
                {" "}
                Du kan også trække et billede herhen.
              </span>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <label
              className={`${enhanced ? PRIMARY_BUTTON : BUTTON} cursor-pointer has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-300`}
            >
              {photo ? "Skift billede" : "Vælg billede"}
              <input
                ref={input}
                type="file"
                name="photo"
                accept="image/*"
                required
                className="sr-only"
                onChange={(event) => {
                  if (enhanced) open(event.target.files?.[0]);
                }}
              />
            </label>
            {!enhanced && (
              <button type="submit" className={PRIMARY_BUTTON}>
                Gem billede
              </button>
            )}
            {photo && enhanced && (
              <button type="button" onClick={remove} disabled={busy !== null} className={BUTTON}>
                {busy === "remove" ? "Fjerner …" : "Fjern billede"}
              </button>
            )}
          </div>
          {statusLine}
        </div>
      </form>
      {photo && !enhanced && (
        <form action="/api/admin/team/photo" method="post" className="mt-3">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="remove" value="1" />
          <button type="submit" className={BUTTON}>
            Fjern billede
          </button>
        </form>
      )}
    </div>
  );
}
