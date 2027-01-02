import type { ExperimentalThreadRailProps } from "@get-bb/plugin-sdk";
import { experimental_InfoSection as InfoSection } from "@get-bb/plugin-sdk/app";
import type { ThreadStatus } from "./artwork.js";
import { useT } from "./i18n.js";
import { MascotFigure } from "./mascot-figure.js";
import type { MascotSize } from "./settings.js";
import { useThreadMascot } from "./use-mascot.js";

const CARD_SIZE_CLASS: Readonly<Record<MascotSize, string>> = {
  compact: "h-24 w-24",
  medium: "h-32 w-32",
  large: "h-40 w-40",
};

const RAIL_SIZE_CLASS: Readonly<Record<MascotSize, string>> = {
  compact: "h-16 w-16",
  medium: "h-20 w-20",
  large: "h-24 w-24",
};

function StatusPill({
  status,
  animate,
  accentColor,
}: {
  status: ThreadStatus;
  animate: boolean;
  accentColor: string;
}) {
  const t = useT();
  if (status === "working") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-foreground">
        <span
          aria-hidden="true"
          style={{ backgroundColor: accentColor }}
          className={`h-1.5 w-1.5 rounded-full ${animate ? "mm-status-dot" : ""}`}
        />
        {t("working")}
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive">
        {t("error")}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full px-1.5 py-0.5 text-[11px] text-muted-foreground">
      {t("idle")}
    </span>
  );
}

export function ThreadMascotInfo({
  threadId,
  drawer = false,
}: {
  threadId: string;
  drawer?: boolean;
}) {
  const { settings, selected, status } = useThreadMascot(threadId);
  const visible = settings.showInThreadCard || (drawer && settings.showInThreadHeader);
  if (!visible || !selected) return null;
  const { mascot, size, detail, animate } = selected;

  return (
    <InfoSection
      label={mascot.displayName}
      trailing={<StatusPill status={status} animate={animate} accentColor={mascot.accentColor} />}
    >
      <div className="flex flex-col items-center px-2 pb-1.5 pt-1">
        <MascotFigure
          key={mascot.id}
          selected={selected}
          sizeClass={CARD_SIZE_CLASS[size]}
          pose={status}
        />
        <span className="mt-1 max-w-full truncate text-[11px] text-muted-foreground" title={detail}>
          {detail}
        </span>
      </div>
    </InfoSection>
  );
}

export function ThreadMascotRailItem({ threadId, visible }: ExperimentalThreadRailProps) {
  const t = useT();
  const { settings, selected, status } = useThreadMascot(threadId);
  if (!visible || !settings.showInThreadRail || !selected) return null;

  return (
    <div
      className="flex flex-col items-center gap-1 pt-2"
      title={status === "idle" ? selected.label : `${selected.label} · ${t(status)}`}
    >
      <MascotFigure
        key={selected.mascot.id}
        selected={selected}
        sizeClass={RAIL_SIZE_CLASS[selected.size]}
        pose={status}
        compact
      />
    </div>
  );
}
