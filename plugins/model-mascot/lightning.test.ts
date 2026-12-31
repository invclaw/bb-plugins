import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Lightning } from "./lightning.js";
import { MASCOT_CATALOG, PORTRAIT_STYLES, mascotForTier } from "./mascots.js";

test("only awakened portraits get the accessory, including with motion disabled", () => {
  for (const base of MASCOT_CATALOG) {
    for (const tier of ["default", "fast", "ultrafast"]) {
      const mascot = mascotForTier(base, tier);
      assert.ok(mascot);
      for (const style of ["original", ...PORTRAIT_STYLES] as const) {
        const expected: boolean =
          style !== "original" && tier !== "default" &&
          (base.id === "gpt" || base.id === "claude");
        for (const animate of [true, false]) {
          const markup = renderToStaticMarkup(
            createElement(Lightning, { mascot, style, animate }),
          );
          assert.equal(markup !== "", expected, [base.id, tier, style].join(" "));
        }
      }
    }
  }
});
