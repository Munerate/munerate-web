"use client";

import { useEffect, useRef } from "react";
import type { MachineStage as Stage, SceneId } from "@/lib/machines";
import styles from "./MachineStage.module.css";

export type MachineScene = SceneId;

interface Props {
  scene: MachineScene;
  /** Sets the stage's size; give it an aspect-ratio. Defaults to 4 / 3. */
  className?: string;
  /** What the drawing shows, for people who cannot see it. */
  label: string;
  /**
   * Let the drawing run 12% past its box on every side and dissolve there,
   * so no edge of the stage is ever visible. On by default.
   */
  bleed?: boolean;
  /** A sideways drag turns the view a little; it eases back on release. */
  interactive?: boolean;
}

/**
 * A living engraving (src/lib/machines), drawn so it reads as the page's own
 * guilloché gathered into a form. The canvas is transparent and fades out at
 * its edges; the field runs behind and through it.
 *
 * three.js is loaded only when the stage nears the viewport. The loop stops
 * off-screen and in a hidden tab; reduced motion gets one composed still
 * frame and no loop. Without WebGL2 nothing is drawn and the layout holds.
 * All stages on a page share one WebGL context.
 */
export function MachineStage({ scene, className, label, bleed = true, interactive = false }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    let stage: Stage | null = null;
    let dead = false;
    let near = false;
    let loading = false;
    let themeObserver: MutationObserver | null = null;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");

    const applyActive = () => stage?.setActive(near && document.visibilityState !== "hidden");

    // Scroll position of the stage through the viewport: 0 as it enters at
    // the bottom, 1 as it leaves at the top.
    let ticking = false;
    const measure = () => {
      ticking = false;
      if (!stage || !near) return;
      const r = wrap.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      stage.setProgress((vh - r.top) / (vh + r.height));
      // How much of the box is inside the viewport: rising as it comes in
      // from below, 1 while the whole box is on screen, falling as it leaves
      // through the top. (A box taller than the viewport counts as wholly in
      // once it covers the screen.)
      const h = Math.min(r.height, vh) || 1;
      const visible = Math.max(0, Math.min(1, (vh - r.top) / h, r.bottom / h));
      stage.setVisibility(visible);
      wrap.dataset.visible = visible.toFixed(2);
    };
    const onScroll = () => {
      if (ticking || !near) return;
      ticking = true;
      requestAnimationFrame(measure);
    };

    const onPointer = (e: PointerEvent) => {
      if (!stage || !near || e.pointerType === "touch") return;
      const r = wrap.getBoundingClientRect();
      stage.setPointer(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    };

    // Drag to turn the view; release and it eases home.
    let dragFrom: { x: number; y: number; id: number } | null = null;
    const onDown = (e: PointerEvent) => {
      if (!interactive || !stage || e.button !== 0) return;
      dragFrom = { x: e.clientX, y: e.clientY, id: e.pointerId };
      wrap.setAttribute("data-dragging", "");
    };
    const onDrag = (e: PointerEvent) => {
      if (!dragFrom || e.pointerId !== dragFrom.id || !stage) return;
      const r = wrap.getBoundingClientRect();
      stage.setDrag((e.clientX - dragFrom.x) / (r.width * 0.6), (e.clientY - dragFrom.y) / (r.height * 0.6));
    };
    const onUp = (e: PointerEvent) => {
      if (!dragFrom || e.pointerId !== dragFrom.id) return;
      dragFrom = null;
      wrap.removeAttribute("data-dragging");
      stage?.setDrag(0, 0);
    };

    const start = async () => {
      if (loading || stage || dead) return;
      loading = true;
      try {
        const lib = await import("@/lib/machines");
        if (dead) return;
        stage = lib.createMachineStage(canvas, {
          scene,
          motion: mq.matches ? 0 : 1,
          colors: lib.paletteFromCss(wrap),
          bleed,
        });
        if (!stage) return; // no WebGL2
        const repaint = () => stage?.setPalette(lib.paletteFromCss(wrap));
        themeObserver = new MutationObserver(repaint);
        themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
        measure();
        applyActive();
        wrap.setAttribute("data-ready", "");
      } catch {
        /* the chunk failed to load: leave the space empty */
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        near = entries.some((e) => e.isIntersecting);
        if (near && !stage) void start();
        applyActive();
        if (near) measure();
      },
      { rootMargin: "300px 0px" },
    );
    io.observe(wrap);

    const onMotion = () => stage?.setMotion(mq.matches ? 0 : 1);
    mq.addEventListener("change", onMotion);
    document.addEventListener("visibilitychange", applyActive);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    window.addEventListener("pointermove", onPointer, { passive: true });
    wrap.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onDrag, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);

    return () => {
      dead = true;
      io.disconnect();
      themeObserver?.disconnect();
      mq.removeEventListener("change", onMotion);
      document.removeEventListener("visibilitychange", applyActive);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("pointermove", onPointer);
      wrap.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onDrag);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      stage?.destroy();
    };
  }, [scene, bleed, interactive]);

  return (
    <div
      ref={wrapRef}
      className={className ? `${styles.stage} ${className}` : styles.stage}
      data-bleed={bleed ? "" : undefined}
      data-interactive={interactive ? "" : undefined}
    >
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </div>
  );
}
