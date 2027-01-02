import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { z } from "zod";
import { DEFAULT_STYLE, DEPTH_ART, STYLES, styleAssets } from "./artwork.js";
import { DEFAULTS, MASCOT_SIZES } from "./settings.js";
import { parseCustomMappings } from "./mascots.js";

function resolveAssetsDir(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [join(here, "assets"), join(here, "..", "assets")];
  for (const candidate of candidates) {
    if (existsSync(join(candidate, "claude.webp"))) {
      return candidate;
    }
  }
  return candidates[0]!;
}

const customMappingsSchema = z.string().superRefine((value, ctx) => {
  const parsed = parseCustomMappings(value);
  if (parsed.errors.length > 0) {
    ctx.addIssue({
      code: "custom",
      message: parsed.errors[0]!,
    });
  }
});

export default function plugin(bb: BbPluginApi) {
  bb.settings.define({
    mascotStyle: {
      type: "select",
      label: "Art style",
      options: STYLES.map((style) => style.id),
      experimental_optionLabels: Object.fromEntries(STYLES.map((style) => [style.id, style.label])),
      default: DEFAULT_STYLE.id,
    },
    showOnNewThread: {
      type: "boolean",
      label: "Show on new-thread screen",
      default: DEFAULTS.showOnNewThread,
    },
    showInThreadHeader: {
      type: "boolean",
      label: "Show mascot pill in thread header",
      default: DEFAULTS.showInThreadHeader,
    },
    showInThreadCard: {
      type: "boolean",
      label: "Show in thread context card",
      default: DEFAULTS.showInThreadCard,
    },
    showInThreadRail: {
      type: "boolean",
      label: "Also show in right thread rail",
      default: DEFAULTS.showInThreadRail,
    },
    useAinaFallback: {
      type: "boolean",
      label: "Use original Aina mascot for unrecognized models",
      default: DEFAULTS.useAinaFallback,
    },
    animateWhenRunning: {
      type: "boolean",
      label: "Animate and show status while running",
      default: DEFAULTS.animateWhenRunning,
    },
    mascotSize: {
      type: "select",
      label: "Mascot size",
      options: [...MASCOT_SIZES],
      experimental_optionLabels: {
        compact: "Compact",
        medium: "Medium (default)",
        large: "Large",
      },
      default: DEFAULTS.mascotSize,
    },
    perchEasterEggChance: {
      type: "number",
      label: "Chance of sitting above the composer with full-body artwork (%)",
      experimental_schema: z.number().int().min(0).max(100),
      default: DEFAULTS.perchEasterEggChance,
    },
    customMappings: {
      type: "string",
      label: "Custom model/provider mappings",
      experimental_multiline: true,
      experimental_schema: customMappingsSchema,
      default: DEFAULTS.customMappings,
    },
  });

  const assetsDir = resolveAssetsDir();
  const assetCache = new Map<string, Uint8Array>();

  const loadAssetBytes = (fileName: string): Uint8Array | null => {
    const cached = assetCache.get(fileName);
    if (cached) return cached;
    const filePath = join(assetsDir, fileName);
    if (!existsSync(filePath)) return null;
    const bytes = new Uint8Array(readFileSync(filePath));
    assetCache.set(fileName, bytes);
    return bytes;
  };

  function registerAsset(file: string, fallback?: string) {
    bb.http.route(
      "GET",
      `/assets/${file}`,
      () => {
        const direct = loadAssetBytes(file);
        const bytes = direct ?? (fallback && loadAssetBytes(fallback));
        if (!bytes) {
          return new Response("Mascot asset not found", { status: 404 });
        }
        return new Response(new Uint8Array(bytes), {
          headers: {
            "content-type": "image/webp",
            "cache-control": direct ? "public, max-age=86400" : "no-cache",
          },
        });
      },
      { auth: "local" },
    );
  }

  for (const style of STYLES) {
    for (const { file, fallback } of styleAssets(style)) registerAsset(file, fallback);
  }
  for (const file of Object.values(DEPTH_ART)) registerAsset(file);
}
