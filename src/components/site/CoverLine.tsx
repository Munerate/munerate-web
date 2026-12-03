"use client";

import { useEffect, useState } from "react";
import styles from "./CoverLine.module.css";

type Act = "rest" | "uses" | "breaks" | "borrows" | "pays";

/**
 * The cover line, in step with the Vitruvian figure beside it. The figure
 * acts out the sentence on a slow loop and announces each act with a
 * `munerate:act` event (src/lib/machines); the matching word takes the
 * accent while that act plays. With no event (reduced motion, no WebGL, the
 * stage off-screen) the line is simply the line.
 */
export function CoverLine() {
  const [act, setAct] = useState<Act>("rest");

  useEffect(() => {
    const onAct = (e: Event) => {
      const next = (e as CustomEvent<{ act?: Act }>).detail?.act;
      if (next) setAct(next);
    };
    window.addEventListener("munerate:act", onAct);
    return () => window.removeEventListener("munerate:act", onAct);
  }, []);

  const word = (w: Exclude<Act, "rest">, text: string) => (
    <span className={styles.word} data-on={act === w ? "" : undefined}>
      {text}
    </span>
  );

  return (
    <h1 className="banner banner--xl">
      AI {word("pays", "pays")} for what it {word("uses", "uses")}, {word("breaks", "breaks")} and{" "}
      {word("borrows", "borrows")}
    </h1>
  );
}
