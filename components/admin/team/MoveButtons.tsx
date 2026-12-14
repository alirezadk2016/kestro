"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { BUTTON } from "@/components/admin/tokens";

/*
 * Up and down in the team's order (14 December 2026): the move is posted
 * in the background and the list redrawn in place, where it reloaded the
 * whole page and jumped. Without JavaScript the forms post as before. An
 * end of the list has no arrow, rather than a dead one.
 */
export default function MoveButtons({
  id,
  name,
  first,
  last,
}: {
  id: string;
  name: string;
  first: boolean;
  last: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function move(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const form = event.currentTarget;
    try {
      /* The answer says where to go rather than redirecting: a fetch that
         follows a redirect leaves the page on the old order if it fails. */
      const response = await fetch("/api/admin/team/move", {
        method: "POST",
        body: new FormData(form),
        credentials: "same-origin",
        headers: { accept: "application/json" },
      });
      const answer = response.ok ? ((await response.json()) as { next?: string }) : null;
      if (!answer?.next?.startsWith("/admin/team")) {
        form.submit();
        return;
      }
      router.replace(answer.next, { scroll: false });
      router.refresh();
    } catch {
      form.submit();
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {(["up", "down"] as const).map((direction) => {
        const edge = direction === "up" ? first : last;
        return (
          <form
            key={direction}
            action="/api/admin/team/move"
            method="post"
            onSubmit={move}
            className={edge ? "invisible" : undefined}
            aria-hidden={edge || undefined}
          >
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="dir" value={direction} />
            <button
              type="submit"
              disabled={edge || busy}
              tabIndex={edge ? -1 : undefined}
              aria-label={`Flyt ${name} ${direction === "up" ? "op" : "ned"}`}
              className={`${BUTTON} w-11 px-0`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.75}
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`h-5 w-5 flex-none ${direction === "down" ? "rotate-180" : ""}`}
              >
                <path d="M12 19V5M6 11l6-6 6 6" />
              </svg>
            </button>
          </form>
        );
      })}
    </>
  );
}
