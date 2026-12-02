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
}

/**
 * A living engraving of a machine (src/lib/machines). The canvas is
 * transparent, so the page's guilloché runs behind it.
 *
 * three.js is loaded only when the stage nears the viewport. The loop stops
 * off-screen and in a hidden tab; reduced motion gets one composed still
 * frame and no loop. Without WebGL2 nothing is drawn and the layout holds.
 */
export function MachineStage({ scene, className, label }: Props) {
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
    let themeObserver: MutationObserver | null = null;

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

    return () => {
      dead = true;
      io.disconnect();
      themeObserver?.disconnect();
      mq.removeEventListener("change", onMotion);
      document.removeEventListener("visibilitychange", applyActive);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("pointermove", onPointer);
      stage?.destroy();
    };
  }, [scene]);

  return (
    <div ref={wrapRef} className={className ? `${styles.stage} ${className}` : styles.stage}>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </div>
  );
}
