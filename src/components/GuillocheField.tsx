"use client";

import { useEffect, useRef } from "react";
import {
  MAX_QUIET,
  createGuillocheField,
  darkColors,
  lightColors,
  parsePose,
  type FieldPose,
  type GuillocheOverrides,
  type PoseName,
  type QuietRect,
} from "@/lib/guilloche";

interface Props {
  /** Partial overrides for the field config. Tune in src/lib/guilloche/config.ts first. */
  config?: GuillocheOverrides;
  /**
   * The pose to hold when no `[data-field-pose]` section claims the viewport
   * centre. A preset name from POSES or a pose object. Omit to use the config.
   */
  pose?: PoseName | FieldPose;
}

interface Span {
  top: number;
  bottom: number;
  pose: FieldPose | null;
}

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** Ink is thinned a little beyond the text block's own edge. */
const QUIET_PAD = 10;

/**
 * Full-viewport liquid guilloché: one fixed canvas behind the whole page
 * (see .field in globals.css). It is art-directed from the markup:
 *
 *   data-field-pose="quiet"            on a section: the pose the field eases
 *   data-field-pose='{"band":{…}}'     to while that section holds the
 *                                      viewport centre (preset name or JSON)
 *   data-field-quiet                   on a text block: the ink thins behind
 *                                      it, so the sheaf passes behind copy
 *
 * and it follows the scroll, so the engraving travels with the reader.
 *
 * Layout is read once per resize (document-space boxes are cached); a scroll
 * frame is arithmetic only. Under prefers-reduced-motion the field is a still
 * frame: no flow, no easing. It is redrawn only so the pose and the quiet
 * zones stay locked to the content being read.
 *
 * If WebGL2 is unavailable the canvas stays empty and the ground shows
 * through — no fallback image, by design.
 */
export function GuillocheField({ config, pose }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const field = createGuillocheField(canvas, {
      ...config,
      motion: mq.matches ? 0 : (config?.motion ?? 1),
    });
    if (!field) return;

    // Theme: follow <html data-theme> live (set by ThemeToggle).
    const applyTheme = () => {
      const dark = document.documentElement.dataset.theme === "dark";
      field.setPalette(dark ? darkColors : lightColors, dark ? 1.3 : 1);
    };
    applyTheme();
    const mo = new MutationObserver(applyTheme);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    // Hover surge (dispatched by the wordmark and by the live view).
    const onFocus = (e: Event) =>
      field.setFocus((e as CustomEvent<number>).detail ?? 0);
    window.addEventListener("munerate:focus", onFocus);

    // ---- the director: sections pick the pose, text blocks claim quiet
    const fallback = parsePose(pose ?? null);
    let spans: Span[] = [];
    let boxes: Box[] = [];
    let active: Span | null | undefined; // undefined = nothing applied yet
    let quietKey = "";
    let frame = 0;
    let needMeasure = true;

    const measure = () => {
      const sy = window.scrollY;
      const sx = window.scrollX;
      spans = Array.from(document.querySelectorAll<HTMLElement>("[data-field-pose]")).map((el) => {
        const r = el.getBoundingClientRect();
        return { top: r.top + sy, bottom: r.bottom + sy, pose: parsePose(el.dataset.fieldPose) };
      });
      boxes = Array.from(document.querySelectorAll<HTMLElement>("[data-field-quiet]"))
        .map((el) => {
          const r = el.getBoundingClientRect();
          return { top: r.top + sy, left: r.left + sx, width: r.width, height: r.height };
        })
        .filter((b) => b.width > 0 && b.height > 0);
    };

    const apply = () => {
      frame = 0;
      const first = active === undefined;
      if (needMeasure) {
        needMeasure = false;
        measure();
      }
      const y = window.scrollY;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const centre = y + vh / 2;

      // the section holding the viewport centre, else the nearest one
      let best: Span | null = null;
      let bestDist = Infinity;
      for (const s of spans) {
        const d = centre < s.top ? s.top - centre : centre > s.bottom ? centre - s.bottom : 0;
        if (d < bestDist) {
          bestDist = d;
          best = s;
        }
      }
      if (best !== active) {
        active = best;
        const next = best?.pose ?? fallback;
        if (next || !first) field.setPose(next, first || mq.matches);
      }

      // text blocks on screen, largest visible area first
      const visible: Array<QuietRect & { area: number }> = [];
      for (const b of boxes) {
        const top = b.top - y - QUIET_PAD;
        const left = b.left - window.scrollX - QUIET_PAD;
        const width = b.width + QUIET_PAD * 2;
        const height = b.height + QUIET_PAD * 2;
        const w = Math.min(left + width, vw) - Math.max(left, 0);
        const h = Math.min(top + height, vh) - Math.max(top, 0);
        if (w > 0 && h > 0) visible.push({ x: left, y: top, width, height, area: w * h });
      }
      visible.sort((a, b) => b.area - a.area);
      const zones = visible.slice(0, MAX_QUIET);
      const key = zones.map((z) => `${z.x | 0},${z.y | 0},${z.width | 0},${z.height | 0}`).join(";");
      if (key !== quietKey) {
        quietKey = key;
        field.setQuietZones(zones);
      }

      // the flow belongs to motion; a still frame keeps only pose and zones
      if (!mq.matches) field.setScroll(y);
    };

    const request = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const remeasure = () => {
      needMeasure = true;
      request();
    };

    const onMotion = () => {
      field.setMotion(mq.matches ? 0 : (config?.motion ?? 1));
      request();
    };
    mq.addEventListener("change", onMotion);

    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", remeasure, { passive: true });
    // Islands hydrate, fonts load, panels open: the document's height changes.
    const ro = new ResizeObserver(remeasure);
    ro.observe(document.body);
    request();

    return () => {
      if (frame) cancelAnimationFrame(frame);
      mq.removeEventListener("change", onMotion);
      mo.disconnect();
      ro.disconnect();
      window.removeEventListener("munerate:focus", onFocus);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", remeasure);
      field.destroy();
    };
    // Config and pose are treated as initial-only; changing them remounts nothing on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <canvas ref={ref} className="field" aria-hidden="true" />;
}
