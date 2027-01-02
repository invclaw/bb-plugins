import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { z } from "zod";
import {
  DEPTH_ART,
  FAST_MASCOTS,
  MASCOT_CATALOG,
  MASCOT_SIZES,
  mascotPoses,
  PORTRAIT_STYLES,
  mascotImageFile,
  mascotAssetFile,
  mascotWorkingSheetFile,
  parseCustomMappings,
} from "./mascots.js";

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
      options: ["original", ...PORTRAIT_STYLES],
      experimental_optionLabels: {
        original: "Original (full body)",
        manga: "Manga portrait",
        chibi: "Chibi sticker",
        tarot: "Tarot medallion",
        "neo-chinese": "Modern Chinese portrait",
        "retro-cel": "Retro cel anime",
      },
      default: "original",
    },
    showOnNewThread: {
      type: "boolean",
      label: "Show on new-thread screen",
      default: true,
    },
    showInThreadHeader: {
      type: "boolean",
      label: "Show mascot pill in thread header",
      default: true,
    },
    showInThreadCard: {
      type: "boolean",
      label: "Show in thread context card",
      default: false,
    },
    showInThreadRail: {
      type: "boolean",
      label: "Also show in right thread rail",
      default: false,
    },
    useAinaFallback: {
      type: "boolean",
      label: "Use original Aina mascot for unrecognized models",
      default: true,
    },
    animateWhenRunning: {
      type: "boolean",
      label: "Animate and show status while running",
      default: true,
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
      default: "medium",
    },
    perchEasterEggChance: {
      type: "number",
      label: "Chance of sitting above the composer with full-body artwork (%)",
      experimental_schema: z.number().int().min(0).max(100),
      default: 15,
    },
    customMappings: {
      type: "string",
      label: "Custom model/provider mappings",
      experimental_multiline: true,
      experimental_schema: customMappingsSchema,
      default: "",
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

  for (const mascot of MASCOT_CATALOG) {
    for (const style of PORTRAIT_STYLES) {
      for (const state of mascotPoses(style, mascot)) {
        registerAsset(mascotImageFile(mascot, style, state, false));
      }
    }
  }
  for (const file of Object.values(DEPTH_ART)) registerAsset(file);
  for (const mascot of [...MASCOT_CATALOG, ...FAST_MASCOTS]) {
    for (const state of mascotPoses("original", mascot)) {
      registerAsset(
        mascotAssetFile(mascot.assetId, state),
        mascotAssetFile(mascot.assetId),
      );
    }
    if (mascot.workingSpriteFrames && mascot.workingSpriteFrames > 1) {
      registerAsset(mascotWorkingSheetFile(mascot.assetId));
    }
  }
}
