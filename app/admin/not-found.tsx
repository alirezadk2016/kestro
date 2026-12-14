import Link from "next/link";

/*
 * A page in the panel that does not exist, or a message, a contact or an
 * employee that is gone (14 December 2026): said in the panel's own words
 * instead of the public site's 404. It shows nothing from the archive.
 */
export default function AdminNotFound() {
  return (
    <div className="py-10">
      <h1 className="font-display text-2xl font-extrabold tracking-tight">Findes ikke</h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-paper/75">
        Siden findes ikke, eller det, den viste, er slettet. Brug søgningen, eller gå til
        oversigten.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link
          href="/admin/soeg"
          className="inline-flex min-h-11 items-center rounded-md border border-white/15 px-4 text-sm font-medium text-paper/90 hover:bg-white/5"
        >
          Søg i panelet
        </Link>
        <Link
          href="/admin"
          className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-brand-200 underline underline-offset-4"
        >
          Oversigten
        </Link>
      </div>
    </div>
  );
}
