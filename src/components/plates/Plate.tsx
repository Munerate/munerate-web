"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./Plate.module.css";

/**
 * Engraved plates: illustrations traced from the founder deck into single
 * SVG paths (scripts/plates.py → public/plates). A plate has no colour of its
 * own. It is painted with the theme's ink through a CSS mask, so the same
 * file is navy on the note and paper-white on the engraver's plate, and the
 * field shows through wherever the engraving is not.
 */
export const PLATES = {
  airship: [145, 80],
  arms: [522, 355],
  colossus: [861, 611],
  convoy: [694, 183],
  dice: [355, 205],
  drones: [549, 210],
  exchange: [425, 245],
  foundry: [715, 168],
  genoa: [350, 215],
  herald: [465, 268],
  pascal: [545, 320],
  rocket: [270, 110],
  sentinel: [300, 370],
  skyline: [463, 235],
  watchers: [346, 400],
  works: [585, 255],
  ziggurat: [367, 225],
} as const;

export type PlateName = keyof typeof PLATES;

interface Props {
  name: PlateName;
  className?: string;
  /** Ink strength. "soft" sits behind text; "full" is the subject. */
  tone?: "full" | "soft" | "accent";
  /** Radiating hatch behind the plate, as on the deck's cover. */
  sunburst?: boolean;
  /** Mirror horizontally, so one plate can face either way. */
  flip?: boolean;
}

/** Decorative by design: every plate is aria-hidden and carries no information. */
export function Plate({ name, className, tone = "full", sunburst, flip }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  const [w, h] = PLATES[name];

  // The mask is fetched only when the plate nears the viewport.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin: "400px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const url = `url(/plates/${name}.svg)`;
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={[styles.plate, styles[tone], seen ? styles.seen : "", flip ? styles.flip : "", className ?? ""].join(" ")}
      style={{ aspectRatio: `${w} / ${h}` }}
    >
      {sunburst ? <span className={styles.sunburst} /> : null}
      <span className={styles.ink} style={seen ? { WebkitMaskImage: url, maskImage: url } : undefined} />
    </div>
  );
}
