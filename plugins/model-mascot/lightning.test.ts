import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Accessories } from "./accessories.js";
import { DEFAULT_STYLE, mascotImage, STYLES, type MascotStyle } from "./artwork.js";
import { MascotFigure } from "./mascot-figure.js";
import { MASCOT_BY_ID, MASCOT_CATALOG } from "./mascots.js";

test("the rail keeps the error cue and both mode effects without a dedicated reaction", () => {
  const render = (style: MascotStyle, pose: "error" | "working") =>
    renderToStaticMarkup(
      createElement(MascotFigure, {
        selected: {
          mascot: MASCOT_BY_ID.gpt,
          label: "GPT",
          detail: "GPT",
          size: "medium",
          pluginId: "model-mascot",
          style,
          serviceTier: "ultrafast",
          effect: "persistent",
          animate: false,
        },
        pose,
        sizeClass: "h-20 w-20",
        compact: true,
      }),
    );
  const style = { id: "manga", label: "Two poses" } as const;
  const failed = render(style, "error");
  assert.match(failed, /manga-gpt\.webp/);
  assert.doesNotMatch(failed, /-(fast|error)\.webp/);
  assert.match(failed, />!<\/span>/);
  assert.match(failed, /mm-lightning-front/);
  assert.match(failed, /mm-halo/);

  const retry = render(style, "working");
  assert.match(retry, /manga-gpt-working\.webp/);
  assert.doesNotMatch(retry, />!<\/span>/);
  const dedicated = render({ ...style, errorArt: ["gpt"] }, "error");
  assert.match(dedicated, /manga-gpt-error\.webp/);
  assert.doesNotMatch(dedicated, />!<\/span>/);
});

test("only awakened portraits get the accessory, including with motion disabled", () => {
  for (const base of MASCOT_CATALOG) {
    for (const tier of ["default", "fast", "ultrafast"]) {
      for (const style of STYLES) {
        const image = mascotImage(style, base.id, "idle", { serviceTier: tier });
        const expected: boolean =
          style.id !== "original" &&
          tier !== "default" &&
          (base.id === "gpt" || base.id === "claude");
        for (const animate of [true, false]) {
          const markup = renderToStaticMarkup(
            createElement(Accessories, {
              lightning: image.lightning,
              style: style.id,
              animate,
              effect: null,
              pluginId: "model-mascot",
            }),
          );
          assert.equal(markup !== "", expected, [base.id, tier, style.id].join(" "));
        }
      }
    }
  }
});

test("Persistent keeps its own halo behind Fast and leaves the foreground lightning visible", () => {
  const render = (style: MascotStyle, animate: boolean) =>
    renderToStaticMarkup(
      createElement(Accessories, {
        lightning: mascotImage(style, "gpt", "working", { serviceTier: "fast" }).lightning,
        style: style.id,
        animate,
        effect: "persistent",
        pluginId: "model-mascot",
      }),
    );

  for (const animate of [true, false]) {
    const original = render(DEFAULT_STYLE, animate);
    assert.match(original, /gpt-halo\.webp/);
    assert.doesNotMatch(original, /<svg/);
    for (const style of STYLES) {
      if (style.id === "original") continue;
      const combined = render(style, animate);
      assert.doesNotMatch(combined, /gpt-halo\.webp|mm-lightning-back/);
      assert.match(combined, /mm-halo/);
      assert.match(combined, /mm-lightning-front/);
      assert.equal(combined.includes("mm-current"), animate);
    }
  }
});
