"use client";

import { useState } from "react";

import { BUTTON, INPUT, PRIMARY_BUTTON } from "@/components/admin/tokens";

type Row = { key: number; text: string; qty: string; price: string };

const number = (value: string) => {
  const parsed = Number(
    value.replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."),
  );
  return Number.isFinite(parsed) ? parsed : 0;
};
const kr = (value: number) =>
  `${value.toLocaleString("da-DK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kr.`;

/*
 * A new quote (14 December 2026): lines of text, quantity and unit price
 * in kroner before VAT, a note, how long it holds and its language. The
 * sums are shown as they are typed; the server checks and counts them
 * again. Without JavaScript the form posts its first three rows.
 */
export default function QuoteForm({ id, english }: { id: string; english: boolean }) {
  const [rows, setRows] = useState<Row[]>([
    { key: 1, text: "", qty: "1", price: "" },
    { key: 2, text: "", qty: "", price: "" },
    { key: 3, text: "", qty: "", price: "" },
  ]);
  const net = rows.reduce((sum, row) => sum + number(row.qty) * number(row.price), 0);
  const vat = Math.round(net * 25) / 100;
  const update = (key: number, field: keyof Omit<Row, "key">, value: string) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, [field]: value } : row)));

  return (
    <form method="post" action="/api/admin/tilbud" className="mt-4 space-y-4" data-quote-form>
      <input type="hidden" name="op" value="create" />
      <input type="hidden" name="id" value={id} />
      <div className="hidden grid-cols-[minmax(0,1fr)_5rem_8rem_2.75rem] gap-2 text-[13px] font-medium text-paper/75 sm:grid">
        <span>Beskrivelse</span>
        <span>Antal</span>
        <span>Stykpris, kr.</span>
        <span className="sr-only">Fjern</span>
      </div>
      <ol className="space-y-3 sm:space-y-2">
        {rows.map((row, index) => (
          <li
            key={row.key}
            className="grid grid-cols-[minmax(0,1fr)_5rem_8rem_2.75rem] gap-2 max-sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.75rem]"
          >
            <label className="sr-only" htmlFor={`quote-text-${row.key}`}>
              Linje {index + 1}, beskrivelse
            </label>
            <input
              id={`quote-text-${row.key}`}
              name="text"
              value={row.text}
              maxLength={200}
              onChange={(event) => update(row.key, "text", event.target.value)}
              placeholder={index === 0 ? "For eksempel Lenovo ThinkPad T480, i5, 16 GB" : ""}
              className={`${INPUT} w-full placeholder:text-paper/55 max-sm:col-span-3`}
            />
            <label className="sr-only" htmlFor={`quote-qty-${row.key}`}>
              Linje {index + 1}, antal
            </label>
            <input
              id={`quote-qty-${row.key}`}
              name="qty"
              inputMode="decimal"
              value={row.qty}
              onChange={(event) => update(row.key, "qty", event.target.value)}
              placeholder="Antal"
              className={`${INPUT} w-full tabular-nums placeholder:text-paper/55`}
            />
            <label className="sr-only" htmlFor={`quote-price-${row.key}`}>
              Linje {index + 1}, stykpris i kroner uden moms
            </label>
            <input
              id={`quote-price-${row.key}`}
              name="price"
              inputMode="decimal"
              value={row.price}
              onChange={(event) => update(row.key, "price", event.target.value)}
              placeholder="Pris"
              className={`${INPUT} w-full tabular-nums placeholder:text-paper/55`}
            />
            <button
              type="button"
              onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))}
              disabled={rows.length === 1}
              aria-label={`Fjern linje ${index + 1}`}
              className="inline-flex min-h-11 items-center justify-center rounded-md text-lg text-paper/70 hover:bg-white/5 hover:text-paper disabled:opacity-40"
            >
              ×
            </button>
          </li>
        ))}
      </ol>
      {rows.length < 20 && (
        <button
          type="button"
          onClick={() =>
            setRows((current) => [
              ...current,
              { key: Math.max(...current.map((row) => row.key)) + 1, text: "", qty: "", price: "" },
            ])
          }
          className="inline-flex min-h-11 items-center text-sm font-medium text-brand-200 hover:text-paper"
        >
          Tilføj en linje
        </button>
      )}
      <dl
        className="ml-auto grid max-w-xs grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-sm tabular-nums"
        aria-live="polite"
      >
        <dt className="text-paper/75">Subtotal</dt>
        <dd className="text-right">{kr(net)}</dd>
        <dt className="text-paper/75">Moms 25 %</dt>
        <dd className="text-right">{kr(vat)}</dd>
        <dt className="font-semibold">I alt</dt>
        <dd className="text-right font-semibold">{kr(net + vat)}</dd>
      </dl>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="quote-valid" className="mb-1.5 block text-sm font-medium text-paper/80">
            Gælder i
          </label>
          <select id="quote-valid" name="valid_days" defaultValue="14" className={`${INPUT} w-full`}>
            {[7, 14, 30].map((days) => (
              <option key={days} value={days}>
                {days} dage
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="quote-lang" className="mb-1.5 block text-sm font-medium text-paper/80">
            Sprog
          </label>
          <select
            id="quote-lang"
            name="lang"
            defaultValue={english ? "en" : "da"}
            className={`${INPUT} w-full`}
          >
            <option value="da">Dansk</option>
            <option value="en">Engelsk</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="quote-note" className="mb-1.5 block text-sm font-medium text-paper/80">
          Note på tilbuddet
        </label>
        <textarea
          id="quote-note"
          name="note"
          rows={3}
          maxLength={1500}
          className={`${INPUT} w-full py-3 leading-6`}
          placeholder="For eksempel levering, betaling eller hvad prisen forudsætter"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={PRIMARY_BUTTON}>
          Opret tilbuddet
        </button>
        <button type="reset" className={BUTTON} onClick={() => setRows(rows.slice(0, 1).map((row) => ({ ...row, text: "", qty: "1", price: "" })))}>
          Ryd
        </button>
      </div>
      <p className="text-[13px] leading-5 text-paper/70">
        Priser skrives i kroner uden moms. Tilbuddet gemmes, og du ser PDF&apos;en, før du sender den.
      </p>
    </form>
  );
}
