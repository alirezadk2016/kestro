"use client";

import { useEffect } from "react";

/*
 * The knowledge hub's cards in depth (24 December 2026, the owner: make the
 * page 3D, and let the card under the pointer stand out). One listener for
 * the whole page rather than one per card, so the cards stay server
 * components: the card under the mouse gets `data-tilt-active` and four
 * custom properties, and the stylesheet does the rest (`.tilt-card` in
 * globals.css): a few degrees of turn towards the pointer, a lift, the
 * card's contents a step nearer than its face, and a soft light where the
 * pointer is.
 *
 * Only for a mouse or trackpad: a finger has no hover, and a card that
 * turned under a thumb would turn while the page scrolls. With reduced
 * motion the card only lifts, by the stylesheet, and never turns.
 */
const MAX_TURN = 6; // degrees at the card's edge

export default function TiltField() {
  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let active: HTMLElement | null = null;
    let frame = 0;
    let x = 0;
    let y = 0;

    const paint = () => {
      frame = 0;
      if (!active) return;
      const box = active.getBoundingClientRect();
      const px = Math.min(Math.max((x - box.left) / box.width, 0), 1);
      const py = Math.min(Math.max((y - box.top) / box.height, 0), 1);
      const turn = calm.matches ? 0 : MAX_TURN;
      active.style.setProperty("--ry", `${((px - 0.5) * 2 * turn).toFixed(2)}deg`);
      active.style.setProperty("--rx", `${((0.5 - py) * 2 * turn).toFixed(2)}deg`);
      active.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      active.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    };

    const release = () => {
      if (!active) return;
      active.removeAttribute("data-tilt-active");
      for (const name of ["--rx", "--ry", "--mx", "--my"]) active.style.removeProperty(name);
      active = null;
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !fine.matches) return;
      const card =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>("[data-tilt]")
          : null;
      if (card !== active) {
        release();
        if (card) {
          active = card;
          card.setAttribute("data-tilt-active", "");
        }
      }
      if (!active) return;
      x = event.clientX;
      y = event.clientY;
      if (!frame) frame = requestAnimationFrame(paint);
    };

    const onOut = (event: PointerEvent) => {
      if (!event.relatedTarget) release();
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerout", onOut);
    window.addEventListener("blur", release);
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerout", onOut);
      window.removeEventListener("blur", release);
      if (frame) cancelAnimationFrame(frame);
      release();
    };
  }, []);

  return null;
}
