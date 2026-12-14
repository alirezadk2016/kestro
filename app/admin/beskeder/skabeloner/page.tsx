import type { Metadata } from "next";
import Link from "next/link";

import { ArrowLeftIcon } from "@/components/admin/icons";
import { AdminPageHeader } from "@/components/admin/parts";
import { BUTTON, CARD, INPUT, PRIMARY_BUTTON } from "@/components/admin/tokens";
import { roleAtLeast } from "@/lib/admin-accounts";
import { requireAdmin } from "@/lib/admin-auth";
import { listTemplates } from "@/lib/sales-db";

export const metadata: Metadata = { title: "Svarskabeloner" };
export const dynamic = "force-dynamic";

type Query = Record<string, string | string[] | undefined>;
const one = (value: Query[string]) => (typeof value === "string" ? value : "");
const LABEL = "mb-1.5 block text-sm font-medium text-paper/80";
const QUIET =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-white/15 px-3 text-sm font-medium text-paper/85 hover:bg-white/5 hover:text-paper disabled:opacity-40";

function TemplateFields({
  prefix,
  label = "",
  da = "",
  en = "",
}: {
  prefix: string;
  label?: string;
  da?: string;
  en?: string;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="lg:col-span-2">
        <label htmlFor={`${prefix}-label`} className={LABEL}>
          Navn på knappen
        </label>
        <input
          id={`${prefix}-label`}
          name="label"
          required
          maxLength={60}
          defaultValue={label}
          className={`${INPUT} w-full max-w-md`}
        />
      </div>
      <div>
        <label htmlFor={`${prefix}-da`} className={LABEL}>
          Dansk tekst
        </label>
        <textarea
          id={`${prefix}-da`}
          name="body_da"
          required
          rows={7}
          maxLength={4000}
          defaultValue={da}
          className={`${INPUT} w-full py-3 leading-6`}
        />
      </div>
      <div>
        <label htmlFor={`${prefix}-en`} className={LABEL}>
          Engelsk tekst <span className="font-normal text-paper/70">(valgfri)</span>
        </label>
        <textarea
          id={`${prefix}-en`}
          name="body_en"
          rows={7}
          maxLength={4000}
          defaultValue={en}
          className={`${INPUT} w-full py-3 leading-6`}
        />
      </div>
    </div>
  );
}

/*
 * The reply templates (14 December 2026), written in the panel instead of
 * in the code: a name for the button, the Danish text and the English one.
 * {fornavn}, {navn} and {firma} are filled in with the customer's.
 */
export default async function TemplatesPage({ searchParams }: { searchParams: Promise<Query> }) {
  await requireAdmin();
  const actor = await requireAdmin();
  const canWrite = roleAtLeast(actor.role, "office");
  const query = await searchParams;
  const templates = await listTemplates();
  const error = one(query.fejl);

  return (
    <div className="space-y-6">
      <Link
        href="/admin/beskeder"
        className="inline-flex min-h-11 items-center gap-2 text-sm text-paper/75 hover:text-paper"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Beskeder
      </Link>
      <AdminPageHeader
        eyebrow="Beskeder"
        title="Svarskabeloner"
        description="Knapperne over svarfeltet. Skriv {fornavn}, {navn} eller {firma}, så sættes kundens ind."
      />
      {(query.gemt || query.slettet || error) && (
        <p
          role={error ? "alert" : "status"}
          className={`rounded-lg border px-4 py-3 text-sm ${error ? "border-amber-400/30 bg-amber-400/[0.07] text-amber-100" : "border-emerald-400/25 bg-emerald-400/[0.07] text-emerald-100"}`}
        >
          {error === "bekraeft"
            ? "Sæt hak, før du sletter en skabelon."
            : error
              ? error.slice(0, 200)
              : query.slettet
                ? "Skabelonen er slettet."
                : "Skabelonen er gemt."}
        </p>
      )}
      <ol className="space-y-4" data-templates>
        {templates.map((template, index) => (
          <li
            key={template.id}
            id={`skabelon-${template.id}`}
            className={`${CARD} scroll-mt-6 p-5 sm:p-6`}
          >
            <form method="post" action="/api/admin/skabeloner" className="space-y-4">
              <input type="hidden" name="op" value="save" />
              <input type="hidden" name="id" value={template.id} />
              <TemplateFields
                prefix={`t-${template.id}`}
                label={template.label}
                da={template.body_da}
                en={template.body_en}
              />
              {canWrite && (
                <button type="submit" className={BUTTON}>
                  Gem skabelonen
                </button>
              )}
            </form>
            {canWrite && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
                <form method="post" action="/api/admin/skabeloner">
                  <input type="hidden" name="op" value="up" />
                  <input type="hidden" name="id" value={template.id} />
                  <button type="submit" className={QUIET} disabled={index === 0}>
                    Flyt op
                  </button>
                </form>
                <form method="post" action="/api/admin/skabeloner">
                  <input type="hidden" name="op" value="down" />
                  <input type="hidden" name="id" value={template.id} />
                  <button type="submit" className={QUIET} disabled={index === templates.length - 1}>
                    Flyt ned
                  </button>
                </form>
                <form
                  method="post"
                  action="/api/admin/skabeloner"
                  className="ml-auto flex flex-wrap items-center gap-3"
                >
                  <input type="hidden" name="op" value="delete" />
                  <input type="hidden" name="id" value={template.id} />
                  <label className="inline-flex min-h-11 items-center gap-2 text-sm text-paper/80">
                    <input type="checkbox" name="confirm" required className="check check-danger" />
                    Slet
                  </label>
                  <button
                    type="submit"
                    className={`${QUIET} border-red-400/40 text-red-100 hover:border-red-300/70`}
                  >
                    Slet skabelonen
                  </button>
                </form>
              </div>
            )}
          </li>
        ))}
      </ol>
      {canWrite && templates.length < 20 && (
        <section aria-labelledby="new-template" className={`${CARD} p-5 sm:p-6`}>
          <h2 id="new-template" className="text-base font-semibold">
            Ny skabelon
          </h2>
          <form method="post" action="/api/admin/skabeloner" className="mt-4 space-y-4">
            <input type="hidden" name="op" value="save" />
            <TemplateFields prefix="new" />
            <button type="submit" className={PRIMARY_BUTTON}>
              Tilføj skabelonen
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
