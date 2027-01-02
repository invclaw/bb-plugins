import type { PluginHomepageSectionProps } from "@get-bb/plugin-sdk";
import { useHomePerch } from "./home-perch.js";
import { MascotFigure } from "./mascot-figure.js";
import type { MascotSize } from "./settings.js";
import { useNewThreadMascot } from "./use-mascot.js";
import { useMediaMatches } from "./use-mascot-settings.js";

const NEW_THREAD_SIZE_CLASS: Readonly<Record<MascotSize, string>> = {
  compact: "h-24 w-24 sm:h-36 sm:w-36",
  medium: "h-32 w-32 sm:h-48 sm:w-48",
  large: "h-36 w-36 sm:h-60 sm:w-60",
};

const NEW_THREAD_SITTING_SIZE_CLASS: Readonly<Record<MascotSize, string>> = {
  compact: "h-20 w-20 sm:h-28 sm:w-28",
  medium: "h-24 w-24 sm:h-36 sm:w-36",
  large: "h-28 w-28 sm:h-44 sm:w-44",
};

export function NewThreadMascotHero(_props: PluginHomepageSectionProps) {
  const { selected, settings, hasText } = useNewThreadMascot();
  const isDesktop = useMediaMatches("(min-width: 640px)");
  const { heroRef, spriteWrapRef, isPerched, isHoppingUp, offset } = useHomePerch({
    mascot: selected?.mascot ?? null,
    style: settings.mascotStyle,
    chance: settings.perchEasterEggChance,
    enabled: settings.showOnNewThread && isDesktop,
    hasText,
    animate: settings.animateWhenRunning,
  });

  if (!settings.showOnNewThread || !selected) return null;

  const spriteMotionClass = !settings.animateWhenRunning
    ? ""
    : isPerched
      ? "mm-sprite-sitting"
      : isHoppingUp
        ? "mm-sprite-hop-up"
        : "mm-sprite-idle";

  return (
    <div
      ref={heroRef}
      data-model-mascot-hero=""
      data-model-mascot-perched={isPerched ? "true" : "false"}
      className="pointer-events-none flex flex-col items-center justify-center pb-1 pt-0 sm:py-6"
    >
      <div
        style={{ transform: `translateY(${offset}px)` }}
        className={`mm-hero-mover flex flex-col items-center ${isHoppingUp ? "mm-hero-mover-hopping" : ""}`}
      >
        <MascotFigure
          stageRef={spriteWrapRef}
          selected={selected}
          pose={isPerched ? "sitting" : "idle"}
          sizeClass={
            isPerched
              ? NEW_THREAD_SITTING_SIZE_CLASS[selected.size]
              : NEW_THREAD_SIZE_CLASS[selected.size]
          }
          motionClass={spriteMotionClass}
        />
        <div
          className={`mt-1 flex max-w-full items-center gap-1.5 text-xs text-muted-foreground transition-opacity duration-300 sm:mt-1.5 ${
            isPerched ? "opacity-0" : "opacity-100"
          }`}
        >
          <span className="max-w-64 truncate font-medium text-foreground/85">{selected.label}</span>
        </div>
      </div>
    </div>
  );
}

export const HOMEPAGE_SLOT_ID = "mascot-hero";

export function mountHomepageLayout({ pluginId }: { pluginId: string }) {
  const anchor = `plugin-homepage:${pluginId}:${HOMEPAGE_SLOT_ID}`;
  const escapedAnchor = anchor.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
  const sectionSelector = `section[id="${escapedAnchor}"]`;
  const style = document.createElement("style");
  style.dataset.modelMascotHomepage = "";
  style.textContent = `
${sectionSelector} > h2 {
  display: none;
}
${sectionSelector}:not(:has([data-model-mascot-hero])) {
  display: none;
}
[data-testid="root-compose-compact-home"] > [data-page-scroll-viewport=""]:has([data-model-mascot-perched="true"]) {
  overflow: visible;
  position: relative;
  z-index: 2;
}
[data-testid="root-compose-compact-home"] > [data-page-scroll-viewport=""] > [data-testid="plugin-homepage-sections"]:has(> ${sectionSelector}:only-child) {
  margin-top: 0;
  min-height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
/* The host spacer budgets for recents, not the absolutely positioned hero.
   Leave the largest sprite, its label and the top of the arc in view. */
[data-testid="root-compose-compact-scroll-content"]:has([data-model-mascot-hero]) {
  --mm-home-gap: clamp(1rem, min(11vh, 50vh - 19rem), 5.75rem);
  --mm-home-height: 11rem;
}
@media (min-width: 640px) {
  [data-testid="root-compose-compact-scroll-content"]:has([data-model-mascot-hero]) {
    --mm-home-height: 20rem;
  }
}
[data-testid="root-compose-compact-leading-spacer"]:has(+ div > [data-testid="plugin-homepage-sections"] > ${sectionSelector}:only-child [data-model-mascot-hero]) {
  min-height: calc(var(--mm-home-height) + var(--mm-home-gap));
}
[data-testid="root-compose-compact-scroll-content"] > div:has(> [data-testid="plugin-homepage-sections"]) {
  position: relative;
}
[data-testid="root-compose-compact-scroll-content"] [data-testid="plugin-homepage-sections"]:has(> ${sectionSelector}:only-child) {
  position: absolute;
  bottom: 100%;
  left: 0;
  right: 0;
  min-height: auto;
  margin-top: 0;
  margin-bottom: 0;
  padding-bottom: var(--mm-home-gap);
}
[data-testid="plugin-homepage-sections"]:has(> ${sectionSelector}:only-child:not(:has([data-model-mascot-hero]))) {
  display: none;
}
`.trim();
  document.head.appendChild(style);
  return () => style.remove();
}
