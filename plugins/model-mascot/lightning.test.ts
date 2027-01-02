import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Accessories } from "./accessories.js";
import {
  MASCOT_BY_ID,
  MASCOT_CATALOG,
  PORTRAIT_STYLES,
  mascotForTier,
  type MascotStyle,
} from "./mascots.js";

test("only awakened portraits get the accessory, including with motion disabled", () => {
  for (const base of MASCOT_CATALOG) {
    for (const tier of ["default", "fast", "ultrafast"]) {
      const mascot = mascotForTier(base, tier);
      assert.ok(mascot);
      for (const style of ["original", ...PORTRAIT_STYLES] as const) {
        const expected: boolean =
          style !== "original" && tier !== "default" && (base.id === "gpt" || base.id === "claude");
        for (const animate of [true, false]) {
          const markup = renderToStaticMarkup(
            createElement(Accessories, {
              mascot,
              style,
              animate,
              effect: null,
              pluginId: "model-mascot",
            }),
          );
          assert.equal(markup !== "", expected, [base.id, tier, style].join(" "));
        }
      }
    }
  }
});

test("Persistent keeps its own halo behind Fast and leaves the foreground lightning visible", () => {
  const mascot = mascotForTier(MASCOT_BY_ID.gpt, "fast");
  assert.ok(mascot);
  const render = (style: MascotStyle, animate: boolean) =>
    renderToStaticMarkup(
      createElement(Accessories, {
        mascot,
        style,
        animate,
        effect: "persistent",
        pluginId: "model-mascot",
      }),
    );

  for (const animate of [true, false]) {
    const original = render("original", animate);
    assert.match(original, /gpt-halo\.webp/);
    assert.doesNotMatch(original, /<svg/);
    for (const style of PORTRAIT_STYLES) {
      const combined = render(style, animate);
      assert.doesNotMatch(combined, /gpt-halo\.webp|mm-lightning-back/);
      assert.match(combined, /mm-halo/);
      assert.match(combined, /mm-lightning-front/);
      assert.equal(combined.includes("mm-current"), animate);
    }
  }
});
