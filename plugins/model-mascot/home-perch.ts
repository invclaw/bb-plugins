import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { mascotPoses, type MascotStyle } from "./artwork.js";
import type { MascotDefinition } from "./mascots.js";
import { shouldTriggerPerchEasterEgg } from "./settings.js";

// Match the seated sprite's pivot in app.css.
const PERCH_OVERHANG_RATIO = 0.31;

type Perch = { key: string; phase: "idle" | "sitting" | "returning" } | { phase: "dismissed" };

export function useHomePerch({
  mascot,
  style,
  chance,
  enabled,
  hasText,
  animate,
}: {
  mascot: MascotDefinition | null;
  style: MascotStyle;
  chance: number;
  enabled: boolean;
  hasText: boolean;
  animate: boolean;
}) {
  const key =
    enabled && mascot && chance > 0 && mascotPoses(style, mascot.id).includes("sitting")
      ? `${style.id}:${mascot.id}:${chance}`
      : null;
  const [perch, setPerch] = useState<Perch | null>(null);

  // Roll once on entry. Changing Fast mode or clearing the draft must not reroll.
  useLayoutEffect(() => {
    if (perch?.phase === "dismissed" || perch?.phase === "returning") return;
    if (!key) {
      if (perch) setPerch(null);
    } else if (key !== perch?.key) {
      const sit = !hasText && shouldTriggerPerchEasterEgg(chance);
      setPerch({ key, phase: sit ? "sitting" : "idle" });
    } else if (hasText && perch.phase === "sitting") {
      setPerch(animate ? { key, phase: "returning" } : { phase: "dismissed" });
    }
  }, [key, chance, hasText, animate, perch]);

  // The return outlives the sitting pose and the keystroke that dismissed it.
  useEffect(() => {
    if (perch?.phase !== "returning") return;
    const timer = window.setTimeout(() => setPerch({ phase: "dismissed" }), 680);
    return () => window.clearTimeout(timer);
  }, [perch]);

  const isPerched = perch?.phase === "sitting" && perch.key === key;
  const isHoppingUp = animate && perch?.phase === "returning" && perch.key === key;
  const heroRef = useRef<HTMLDivElement>(null);
  const spriteWrapRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);

  useLayoutEffect(() => {
    if (!isPerched) return;
    const hero = heroRef.current;
    const sprite = spriteWrapRef.current;
    const viewport = hero?.closest<HTMLElement>('[data-page-scroll-viewport=""]');
    if (!hero || !sprite || !viewport) return;

    const measure = () => {
      // Measure the resting position, excluding the mover's translation.
      const top = hero.getBoundingClientRect().top + sprite.offsetTop;
      const pivot = top + sprite.offsetHeight * (1 - PERCH_OVERHANG_RATIO);
      setOffset(Math.max(0, Math.round(viewport.getBoundingClientRect().bottom - pivot)));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(sprite);
    return () => observer.disconnect();
  }, [isPerched, key]);

  return { heroRef, spriteWrapRef, isPerched, isHoppingUp, offset: isPerched ? offset : 0 };
}
