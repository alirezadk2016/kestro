"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Lang } from "@/lib/i18n";
import type { BuybackSceneRuntime } from "@/lib/buyback-scene";

type RendererState = "poster" | "loading" | "ready" | "fallback";

export default function BuybackScene({ lang, children }: { lang: Lang; children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const repaint = useRef<(() => void) | null>(null);
  const [state, setState] = useState<RendererState>("poster");

  // Commit the ready canvas before its last still is painted. A framebuffer
  // drawn while the poster is visible must not become a blank, idle canvas.
  useLayoutEffect(() => {
    if (state === "ready") repaint.current?.();
  }, [state]);

  useEffect(() => {
    const figure = host.current;
    const element = canvas.current;
    const section = figure?.closest<HTMLElement>("[data-buyback-journey]");
    if (!figure || !element || !section) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (
      navigator as Navigator & {
        connection?: EventTarget & { saveData?: boolean };
      }
    ).connection;
    let runtime: BuybackSceneRuntime | undefined;
    let request: AbortController | undefined;
    let visible = false;
    let loading = false;
    let disposed = false;
    let failed = false;
    let generation = 0;
    let frame = 0;
    let last = 0;
    let stage = 0;
    const allowed = () => !reduced.matches && !connection?.saveData;
    const canDraw = () => !disposed && visible && !document.hidden && allowed();

    function annotate() {
      figure!.dataset.stage = String(stage);
      figure!.dataset.buybackStage = String(stage);
      figure!.dataset.motion = runtime?.moving && canDraw() ? "running" : "idle";
      figure!.dataset.progress = (runtime?.progress ?? stage).toFixed(4);
      figure!.dataset.buybackProgress = figure!.dataset.progress;
      figure!.dataset.frames = String(runtime?.frames ?? 0);
      figure!.dataset.meshes = String(runtime?.meshes ?? 0);
    }
    function pause() {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      annotate();
    }
    function stop(next: RendererState) {
      generation++;
      request?.abort();
      request = undefined;
      pause();
      runtime?.dispose();
      runtime = undefined;
      loading = false;
      annotate();
      if (!disposed) setState(next);
    }
    function fail(reason: "load" | "render" | "context") {
      failed = true;
      figure!.dataset.failure = reason;
      stop("fallback");
    }
    function draw(time: number) {
      frame = 0;
      if (!runtime || !canDraw()) return;
      try {
        runtime.draw(last ? Math.min(time - last, 80) : 0);
        last = time;
        annotate();
        if (runtime.moving) schedule();
      } catch {
        fail("render");
      }
    }
    function schedule() {
      if (!frame && runtime && canDraw()) frame = requestAnimationFrame(draw);
    }
    function select() {
      const selected = section!.querySelector<HTMLInputElement>(
        "input[data-buyback-choice]:checked",
      );
      const next = Number(selected?.value ?? 0);
      stage = Number.isFinite(next) ? Math.max(0, Math.min(3, Math.round(next))) : 0;
      runtime?.setStage(stage);
      annotate();
      schedule();
    }
    function resize() {
      if (!runtime) return;
      const box = figure!.getBoundingClientRect();
      if (!box.width || !box.height) return;
      try {
        runtime.resize(box.width, box.height, devicePixelRatio);
        schedule();
      } catch {
        fail("render");
      }
    }
    async function start() {
      if (disposed || failed || loading || runtime || !canDraw()) return;
      loading = true;
      setState("loading");
      const token = ++generation;
      const controller = new AbortController();
      request = controller;
      let next: BuybackSceneRuntime | undefined;
      try {
        const { createBuybackScene } = await import("@/lib/buyback-scene");
        if (disposed || token !== generation || !canDraw()) return;
        next = await createBuybackScene(element!, controller.signal);
        if (disposed || token !== generation || !allowed()) {
          next.dispose();
          return;
        }
        runtime = next;
        runtime.setStage(stage, true);
        const box = figure!.getBoundingClientRect();
        if (!box.width || !box.height) throw new Error("Buyback stage has no dimensions");
        runtime.resize(box.width, box.height, devicePixelRatio);
        if (canDraw()) {
          runtime.draw(0);
          annotate();
          setState("ready");
        } else {
          // A tab can disappear during loading. Keep the photograph until the
          // first actual draw, rather than replacing it with an empty canvas.
          annotate();
        }
      } catch {
        next?.dispose();
        if (!disposed && token === generation) fail("load");
      } finally {
        if (token === generation) {
          loading = false;
          request = undefined;
          if (!runtime && !failed && !disposed) setState("poster");
        }
      }
    }
    function resume() {
      if (!canDraw()) {
        pause();
        return;
      }
      if (!runtime) {
        void start();
        return;
      }
      select();
      try {
        runtime.draw(0);
        annotate();
        setState("ready");
        schedule();
      } catch {
        fail("render");
      }
    }
    function preferenceChanged() {
      if (!allowed()) stop("poster");
      else resume();
    }
    function pageShown() {
      select();
      resume();
    }
    function contextLost(event: Event) {
      event.preventDefault();
      if (!disposed) fail("context");
    }
    repaint.current = () => {
      if (!runtime || !canDraw()) return;
      try {
        runtime.draw(0);
        annotate();
      } catch {
        fail("render");
      }
    };
    select();
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) resume();
      else pause();
    });
    observer.observe(figure);
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(figure);
    section.addEventListener("change", select);
    window.addEventListener("pageshow", pageShown);
    document.addEventListener("visibilitychange", resume);
    reduced.addEventListener("change", preferenceChanged);
    connection?.addEventListener("change", preferenceChanged);
    element.addEventListener("webglcontextlost", contextLost);
    return () => {
      disposed = true;
      repaint.current = null;
      stop("poster");
      observer.disconnect();
      resizeObserver.disconnect();
      section.removeEventListener("change", select);
      window.removeEventListener("pageshow", pageShown);
      document.removeEventListener("visibilitychange", resume);
      reduced.removeEventListener("change", preferenceChanged);
      connection?.removeEventListener("change", preferenceChanged);
      element.removeEventListener("webglcontextlost", contextLost);
    };
  }, []);

  return (
    <div ref={host} className="buyback-renderer" data-buyback-renderer={state} lang={lang}>
      <div className="buyback-renderer-poster" data-buyback-poster>
        {children}
      </div>
      <canvas
        ref={canvas}
        className="buyback-renderer-canvas"
        aria-hidden="true"
        hidden={state !== "ready"}
      />
    </div>
  );
}
