import { useState, type CSSProperties } from "react";
import type { ExperimentalThreadHeaderTitleProps } from "@get-bb/plugin-sdk";
import { Accessories } from "./accessories.js";
import type { MascotPose, ThreadStatus } from "./artwork.js";
import { useT } from "./i18n.js";
import { poseMotionClass, spriteFor } from "./mascot-figure.js";
import { useThreadMascot, type SelectedMascot } from "./use-mascot.js";

// The pinned SDK predates BB's optional floating-header controls.
type HeaderProps = ExperimentalThreadHeaderTitleProps & {
  readonly headerStyle?: "bar" | "floating";
  readonly threadTitle?: string;
  readonly isSecondaryPanelOpen?: boolean;
  readonly onToggleSecondaryPanel?: () => void;
};

type HeaderContentProps = {
  selected: SelectedMascot;
  status: ThreadStatus;
};

function FloatingHeader({ selected, status }: HeaderContentProps) {
  const { mascot, label, animate, size, style } = selected;
  const sprite = spriteFor(selected, status);
  // Keep the old crop while the browser is painting the previous WebP.
  const [loadedPose, setLoadedPose] = useState<MascotPose>();
  const avatarStyle = { "--mm-accent": mascot.accentColor } as CSSProperties;
  const isRunning = status === "working";
  const isError = status === "error";
  return (
    <>
      <span
        className="mm-portrait"
        {...sprite.frame}
        data-mascot={mascot.id}
        data-pose={loadedPose ?? sprite.pose}
      >
        <Accessories {...sprite.accessories} />
        <span
          className={`mm-floating-chibi mm-floating-chibi-${size} ${isRunning && animate ? "mm-floating-chibi-running" : ""} ${isError ? "mm-floating-chibi-error" : ""}`}
          style={avatarStyle}
        >
          {isRunning && animate ? (
            <span aria-hidden="true" className="mm-floating-chibi-aura" />
          ) : null}
          <img
            src={sprite.src}
            onLoad={() => setLoadedPose(sprite.pose)}
            alt={mascot.displayName}
            draggable={false}
            className={`mm-floating-chibi-img object-contain ${poseMotionClass(status, style, animate)}`}
          />
        </span>
      </span>
      <span className="mm-floating-label" style={avatarStyle}>
        {isRunning ? (
          <span
            aria-hidden="true"
            style={{ backgroundColor: mascot.accentColor }}
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${animate ? "mm-status-dot" : ""}`}
          />
        ) : isError ? (
          <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" />
        ) : null}
        <span className="mm-model-name truncate">{label}</span>
      </span>
    </>
  );
}

function BarHeader({ selected, status }: HeaderContentProps) {
  const { mascot, label, animate, style } = selected;
  const sprite = spriteFor(selected, status, false);
  const avatarStyle = { "--mm-accent": mascot.accentColor } as CSSProperties;
  const isRunning = status === "working";
  const isError = status === "error";
  const t = useT();
  return (
    <>
      <span
        data-style={style.id}
        className={`mm-header-avatar ${isRunning && animate ? "mm-header-avatar-running" : ""} ${isError ? "mm-header-avatar-error" : ""}`}
        style={avatarStyle}
      >
        <img
          src={sprite.src}
          alt={mascot.displayName}
          draggable={false}
          className={
            style.id === "original"
              ? "h-full w-full object-cover object-[50%_18%] scale-[1.55]"
              : "h-full w-full object-cover scale-125"
          }
        />
      </span>
      <span className="min-w-0 truncate text-sm font-medium text-foreground">{label}</span>
      {isRunning ? (
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground">
          <span
            aria-hidden="true"
            style={{ backgroundColor: mascot.accentColor }}
            className={`h-1.5 w-1.5 rounded-full ${animate ? "mm-status-dot" : ""}`}
          />
          <span className="hidden sm:inline">{t("working")}</span>
        </span>
      ) : isError ? (
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-destructive">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-destructive" />
          <span className="hidden sm:inline">{t("error")}</span>
        </span>
      ) : null}
    </>
  );
}

export function ThreadMascotHeaderPill({
  threadId,
  headerStyle,
  threadTitle: propTitle,
  isSecondaryPanelOpen,
  onToggleSecondaryPanel,
}: HeaderProps) {
  const t = useT();
  const { settings, selected, status, threadTitle } = useThreadMascot(threadId);
  const resolvedTitle = propTitle || threadTitle || "";
  if (!settings.showInThreadHeader || !selected) {
    if (headerStyle === "floating" && onToggleSecondaryPanel) {
      return (
        <button
          type="button"
          onClick={onToggleSecondaryPanel}
          aria-expanded={isSecondaryPanelOpen}
          className="flex min-w-0 items-center truncate text-sm font-medium text-foreground"
        >
          <span className="truncate">{resolvedTitle}</span>
        </button>
      );
    }
    return <span className="block truncate">{resolvedTitle}</span>;
  }

  const { label } = selected;
  const tooltip = resolvedTitle && resolvedTitle !== label ? `${label} · ${resolvedTitle}` : label;
  const floating = headerStyle === "floating";
  const className = floating
    ? "mm-floating-mascot"
    : "mm-header-pill inline-flex min-w-0 max-w-full items-center gap-2";
  const Content = floating ? FloatingHeader : BarHeader;
  const content = <Content selected={selected} status={status} />;
  if (!onToggleSecondaryPanel) {
    return (
      <span title={tooltip} className={className}>
        {content}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onToggleSecondaryPanel}
      aria-expanded={isSecondaryPanelOpen}
      aria-label={t(isSecondaryPanelOpen ? "close" : "open", { name: label })}
      title={tooltip}
      className={`${className} ${floating ? "" : "rounded-full text-left "}focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`}
    >
      {content}
    </button>
  );
}
