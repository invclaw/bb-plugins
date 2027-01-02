import type { CSSProperties, Ref } from "react";
import { version } from "./package.json";
import { Accessories } from "./accessories.js";
import { mascotImage, type MascotPose, type MascotStyle } from "./artwork.js";
import type { SelectedMascot } from "./use-mascot.js";

export function mascotUrl(pluginId: string, file: string): string {
  return `/api/v1/plugins/${encodeURIComponent(pluginId)}/http/assets/${file}?v=${version}`;
}

export function spriteFor(selected: SelectedMascot, pose: MascotPose, animate = selected.animate) {
  const { mascot, style, pluginId, serviceTier, effect } = selected;
  const image = mascotImage(style, mascot.id, pose, { serviceTier, animate });
  return {
    pose: image.pose,
    src: mascotUrl(pluginId, image.file),
    frame: {
      "data-portrait": style.id === "original" ? undefined : style.id,
      "data-art": image.artId,
      "data-awakened": image.fast || undefined,
    },
    accessories: { pluginId, style: style.id, lightning: image.lightning, effect, animate },
  };
}

function SparkleGlyph({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="currentColor"
      className={`h-3 w-3 ${className}`}
    >
      <path d="M8 1.2l1.45 4.35L13.8 7l-4.35 1.45L8 12.8 6.55 8.45 2.2 7l4.35-1.45L8 1.2z" />
    </svg>
  );
}

export function poseMotionClass(state: MascotPose, style: MascotStyle, animate: boolean): string {
  if (!animate) return "";
  if (state === "error") return "mm-sprite-error";
  return state === "working" && style.id !== "original" ? "mm-sprite-running" : "";
}

// The homepage, context card, info drawer and rail use the same square.
export function MascotFigure({
  selected,
  pose,
  sizeClass,
  compact = false,
  motionClass,
  stageRef,
}: {
  selected: SelectedMascot;
  pose: MascotPose;
  sizeClass: string;
  compact?: boolean;
  motionClass?: string;
  stageRef?: Ref<HTMLDivElement>;
}) {
  const { mascot, style, animate } = selected;
  const sprite = spriteFor(selected, pose);
  const running = pose === "working" && animate;
  const motion = motionClass ?? poseMotionClass(pose, style, animate);
  return (
    <div
      ref={stageRef}
      className="mm-enter mm-stage"
      style={{ "--mm-accent": mascot.accentColor } as CSSProperties}
      {...sprite.frame}
      data-pose={sprite.pose}
      data-compact={compact || undefined}
    >
      <Accessories {...sprite.accessories} />
      {running && <span aria-hidden="true" className="mm-aura" />}
      <img
        src={sprite.src}
        alt={mascot.displayName}
        draggable={false}
        className={`mm-sprite object-contain ${sizeClass} ${motion}`}
      />
      {running && style.id !== "original" && !compact ? (
        <>
          <span aria-hidden="true" className="mm-bubble">
            <span className="mm-bubble-dot" />
            <span className="mm-bubble-dot mm-bubble-dot-2" />
            <span className="mm-bubble-dot mm-bubble-dot-3" />
          </span>
          <SparkleGlyph className="mm-sparkle mm-sparkle-left" />
          <SparkleGlyph className="mm-sparkle mm-sparkle-right" />
        </>
      ) : null}
      {pose === "error" && (!compact || sprite.pose !== "error") ? (
        <span
          aria-hidden="true"
          className="mm-bubble border-destructive/40 text-[11px] font-semibold leading-none text-destructive"
        >
          !
        </span>
      ) : null}
    </div>
  );
}
