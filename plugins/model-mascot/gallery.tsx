import { useMemo, useState } from "react";
import { experimental_usePluginId } from "@get-bb/plugin-sdk/app";
import { mascotImage, mascotPoses, type MascotPose } from "./artwork.js";
import { translateStyleName, useT } from "./i18n.js";
import { mascotUrl, poseMotionClass } from "./mascot-figure.js";
import { MASCOT_CATALOG, resolveMascot } from "./mascots.js";
import { cycleTodayDailyStyle, useMascotSettings } from "./use-mascot-settings.js";

export function MascotSettingsPreview() {
  const t = useT();
  const settings = useMascotSettings();
  const pluginId = experimental_usePluginId();
  const [probe, setProbe] = useState("");
  const [selectedState, setSelectedState] = useState<MascotPose>("idle");
  const states = mascotPoses(settings.mascotStyle);
  const previewState = states.find((state) => state === selectedState) ?? "idle";
  const matched = useMemo(() => {
    const trimmed = probe.trim();
    if (!trimmed) return null;
    return resolveMascot({ model: trimmed, providerId: trimmed }, settings.customRules, {
      fallbackToAina: settings.useAinaFallback,
    });
  }, [probe, settings.customRules, settings.useAinaFallback]);

  const isPixel = settings.mascotStyle.id === "pixel";

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-medium">{t("gallery")}</h3>
        <p className="text-xs text-muted-foreground">{t("description")}</p>
      </div>
      {settings.isDailyStyle ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs">
          <span className="text-foreground">
            {t("dailyActive", { style: translateStyleName(settings.mascotStyle.id, t) })}
          </span>
          <button
            type="button"
            onClick={cycleTodayDailyStyle}
            className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted"
          >
            {t("dailyNext")}
          </button>
        </div>
      ) : null}
      <div className="rounded-lg border border-border bg-card p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-foreground">{t("help")}</div>
            <div className="text-xs text-muted-foreground">
              {t("instructions")}{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-[11px]">acp-codebuddy = glm</code>
            </div>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={probe}
            onChange={(event) => setProbe(event.target.value)}
            placeholder={t("probe")}
            className="mm-probe h-9 min-w-0 flex-1 basis-52 rounded-md border border-border bg-background px-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          />
          {probe.trim() ? (
            <div className="flex items-center gap-2 rounded-md border border-border bg-muted/40 px-2.5 py-1 text-xs">
              {matched ? (
                <>
                  <img
                    src={mascotUrl(
                      pluginId,
                      mascotImage(settings.mascotStyle, matched.id, previewState).file,
                    )}
                    alt={matched.displayName}
                    className={`h-6 w-6 object-contain ${isPixel ? "mm-pixel-art" : ""}`}
                  />
                  <span className="font-medium text-foreground">{matched.displayName}</span>
                  <span className="text-muted-foreground">({matched.id})</span>
                </>
              ) : (
                <span className="text-muted-foreground">{t("missing")}</span>
              )}
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          {t("preview", { count: MASCOT_CATALOG.length })}
        </span>
        <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5 text-xs">
          {states.map((stateKey) => (
            <button
              key={stateKey}
              type="button"
              aria-pressed={previewState === stateKey}
              onClick={() => setSelectedState(stateKey)}
              className={`rounded px-2.5 py-1 text-xs transition-colors ${
                previewState === stateKey
                  ? "bg-background font-medium text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t(stateKey)}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {MASCOT_CATALOG.map((mascot) => {
          const image = mascotImage(settings.mascotStyle, mascot.id, previewState, {
            animate: settings.animateWhenRunning,
          });
          return (
            <div
              key={mascot.id}
              className="flex flex-col items-center rounded-lg border border-border bg-card p-3 text-center"
            >
              <img
                src={mascotUrl(pluginId, image.file)}
                alt={`${mascot.displayName} (${t(image.pose)})`}
                draggable={false}
                className={`mm-sprite h-24 w-24 object-contain ${isPixel ? "mm-pixel-art" : ""} ${poseMotionClass(image.pose, settings.mascotStyle, settings.animateWhenRunning)}`}
              />
              <div className="mt-1.5 text-xs font-medium text-foreground">{mascot.displayName}</div>
              <div className="text-[11px] text-muted-foreground">
                ID: <code className="rounded bg-muted px-1">{mascot.id}</code>
              </div>
              <div
                className="mt-1 line-clamp-2 text-[10px] text-muted-foreground/80"
                title={mascot.defaultKeywords.join(", ")}
              >
                {mascot.defaultKeywords.slice(0, 4).join(" · ")}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
