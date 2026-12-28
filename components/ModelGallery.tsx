"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight, X, ZoomIn } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { Lang } from "@/lib/i18n";
import { licenceLabel, titleLang } from "@/lib/credits";
import type { Model } from "@/lib/models";
import styles from "./ModelGallery.module.css";

export default function ModelGallery({
  images,
  lang,
  name,
  note,
}: {
  images: NonNullable<Model["images"]>;
  lang: Lang;
  name: string;
  note: string;
}) {
  const [selected, setSelected] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const thumbnails = useRef<(HTMLButtonElement | null)[]>([]);
  const titleId = useId();
  const da = lang === "da";
  const item = images[selected];
  const step = (offset: number) =>
    setSelected((index) => (index + offset + images.length) % images.length);
  useEffect(() => {
    if (!zoomed || !dialog.current) return;
    const element = dialog.current;
    const previous = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      element.close();
      document.body.style.overflow = previous;
    };
  }, [zoomed]);
  if (!item) return null;
  const iconClass =
    "inline-flex h-11 w-11 flex-none items-center justify-center rounded border border-white/20 bg-brand-950 text-paper hover:border-brand-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-300";
  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => setZoomed(true)}
        aria-label={da ? `Forstør billede af ${name}` : `Enlarge photo of ${name}`}
        className={`${styles.frame} group relative block w-full overflow-hidden rounded-xl bg-paper-dim ring-1 ring-inset ring-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-300`}
      >
        <Image
          src={item.src}
          alt={item.alt[lang]}
          width={1179}
          height={1120}
          quality={85}
          sizes="(min-width: 1536px) 43vw, (min-width: 1024px) 49vw, 92vw"
          priority={selected === 0}
          fetchPriority={selected === 0 ? "high" : undefined}
          className={`h-full w-full object-contain ${item.photographic ? "" : "p-3 mix-blend-multiply sm:p-6"}`}
        />
        <span className="absolute bottom-3 right-3 flex h-11 w-11 items-center justify-center rounded-lg border border-ink-200 bg-paper text-ink-800 transition-colors group-hover:border-brand-600 group-hover:text-brand-700 motion-reduce:transition-none">
          <ZoomIn size={20} aria-hidden="true" />
        </span>
      </button>
      {images.length > 1 && (
        <div
          className={styles.thumbnails}
          role="group"
          aria-label={da ? "Produktbilleder" : "Product photos"}
        >
          {images.map((image, index) => (
            <button
              key={image.src}
              ref={(element) => {
                thumbnails.current[index] = element;
              }}
              type="button"
              onClick={() => setSelected(index)}
              onKeyDown={(event) => {
                let next = index;
                if (event.key === "ArrowLeft") next = (index - 1 + images.length) % images.length;
                else if (event.key === "ArrowRight") next = (index + 1) % images.length;
                else if (event.key === "Home") next = 0;
                else if (event.key === "End") next = images.length - 1;
                else return;
                event.preventDefault();
                setSelected(next);
                thumbnails.current[next]?.focus();
                thumbnails.current[next]?.scrollIntoView({ block: "nearest", inline: "nearest" });
              }}
              tabIndex={selected === index ? 0 : -1}
              aria-pressed={selected === index}
              aria-label={`${index + 1}: ${image.alt[lang]}`}
              className={`${styles.thumbnail} aspect-[4/3] min-h-11 overflow-hidden rounded-lg border-2 bg-paper-dim focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-300 ${selected === index ? "border-transparent ring-2 ring-paper ring-offset-2 ring-offset-brand-950" : "border-transparent hover:ring-1 hover:ring-white/40 hover:ring-offset-2 hover:ring-offset-brand-950"}`}
            >
              <Image
                src={image.src}
                alt=""
                width={295}
                height={280}
                quality={75}
                sizes="96px"
                className={`h-full w-full object-contain ${image.photographic ? "" : "p-2 mix-blend-multiply"}`}
              />
            </button>
          ))}
        </div>
      )}
      <div className="flex items-start justify-between gap-4">
        <p className="text-[13px] leading-5 text-paper/65">{note}</p>
        {images.length > 1 && (
          <p className="shrink-0 text-xs leading-5 tabular-nums text-paper/75" aria-live="polite">
            <span className="sr-only">{da ? "Billede" : "Photo"} </span>
            {selected + 1} / {images.length}
          </p>
        )}
      </div>
      {item.credit && (
        <p className="flex flex-wrap items-center gap-x-3 text-sm text-paper/75">
          <a
            href={item.credit.source}
            title={item.credit.title}
            className="inline-flex min-h-11 items-center text-brand-300 underline underline-offset-4 hover:text-paper"
          >
            {da ? "Referencefoto" : "Reference photo"}: {item.credit.author}
            {item.credit.title && (
              <span className="sr-only" lang={titleLang(item.credit)}>
                {da ? " – " : " — "}
                {item.credit.title}
              </span>
            )}
          </a>
          <a
            href={item.credit.licenceUrl}
            rel="license"
            className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-paper"
          >
            {licenceLabel(item.credit.licence, lang)}
          </a>
        </p>
      )}
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClose={() => setZoomed(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setZoomed(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            step(-1);
          }
          if (event.key === "ArrowRight") {
            event.preventDefault();
            step(1);
          }
        }}
        className="m-auto max-h-[calc(100svh-2rem)] w-[min(96vw,1100px)] max-w-none overflow-y-auto rounded-lg border border-white/20 bg-brand-950 p-0 text-paper backdrop:bg-black/85"
      >
        {zoomed && (
          <div className="p-3 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-4">
              <p id={titleId} className="min-w-0 text-sm font-semibold">
                {name}{" "}
                <span className="text-paper/75">
                  ({selected + 1}/{images.length})
                </span>
              </p>
              <button
                autoFocus
                type="button"
                onClick={() => setZoomed(false)}
                aria-label={da ? "Luk billeder" : "Close photos"}
                title={da ? "Luk" : "Close"}
                className={iconClass}
              >
                <X aria-hidden="true" size={22} />
              </button>
            </div>
            <div className="relative flex h-[min(65svh,calc(100svh-220px),700px)] items-center justify-center rounded bg-white">
              <Image
                src={item.src}
                alt={item.alt[lang]}
                fill
                quality={90}
                sizes="(max-width: 1100px) 94vw, 1060px"
                className={`object-contain ${item.photographic ? "" : "p-4 mix-blend-multiply sm:p-8"}`}
              />
            </div>
            <div className="mt-3 flex items-center justify-between gap-4">
              {images.length > 1 && (
                <button
                  type="button"
                  onClick={() => step(-1)}
                  aria-label={da ? "Forrige billede" : "Previous photo"}
                  title={da ? "Forrige billede" : "Previous photo"}
                  className={iconClass}
                >
                  <ChevronLeft aria-hidden="true" size={24} />
                </button>
              )}
              <p className="text-center text-sm leading-6 text-paper/85" aria-live="polite">
                {item.alt[lang]}
              </p>
              {images.length > 1 && (
                <button
                  type="button"
                  onClick={() => step(1)}
                  aria-label={da ? "Næste billede" : "Next photo"}
                  title={da ? "Næste billede" : "Next photo"}
                  className={iconClass}
                >
                  <ChevronRight aria-hidden="true" size={24} />
                </button>
              )}
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
