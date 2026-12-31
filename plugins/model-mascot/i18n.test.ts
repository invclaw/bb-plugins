import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { catalogs, i18n, translateDepth } from "./i18n.js";
import { modelLabel } from "./model-label.js";
import plugin from "./server.js";

test("uses BB translations for depth without translating the model variant", () => {
  for (const [locale, low, extra] of [
    ["en", "Low", "Extra High"],
    ["zh-CN", "低", "极高"],
    ["zh-TW", "低", "極高"],
    ["fr", "Low", "Extra High"],
  ]) {
    const depth = (level: string) =>
      translateDepth(level, (key) => i18n.tFor(locale, key));
    assert.equal(
      modelLabel("swe-2-1-medium", "low", "aina", depth),
      "SWE 2.1 Medium · " + low,
    );
    assert.equal(
      modelLabel("gpt-6.3-astra", "xhigh", "gpt", depth),
      "6.3 Astra · " + extra,
    );
    assert.equal(
      modelLabel("Gemini Neon (High)", null, "gemini", depth),
      "Neon · " + i18n.tFor(locale, "high"),
    );
    assert.equal(depth("Custom"), "Custom");
  }
});

for (const locale of ["zh-CN", "zh-TW"] as const) {
  test(locale + " covers all messages and preserves BB placeholders", () => {
    const placeholders = (s: string) => s.match(/\{\w+\}/g)?.sort() ?? [];
    const messages = catalogs[locale];
    assert.deepEqual(
      Object.keys(messages).sort(),
      Object.keys(catalogs.en).sort(),
    );
    for (const key of Object.keys(
      catalogs.en,
    ) as (keyof typeof catalogs.en)[]) {
      assert.ok(messages[key].trim(), key);
      assert.deepEqual(
        placeholders(messages[key]),
        placeholders(catalogs.en[key]),
        key,
      );
    }
    assert.ok(
      i18n.tFor(locale, "open", { name: "6.3 Astra" }).includes("6.3 Astra"),
    );
  });

  test(locale + " translates every registered setting and select option", () => {
    const catalog = JSON.parse(
      readFileSync(
        new URL("./locales/" + locale + ".json", import.meta.url),
        "utf8",
      ),
    );
    let checked = false;
    plugin({
      settings: {
        define(settings: Record<string, { options?: string[] }>) {
          assert.deepEqual(
            Object.keys(catalog.settings).sort(),
            Object.keys(settings).sort(),
          );
          for (const [id, setting] of Object.entries(settings)) {
            assert.ok(catalog.settings[id].label.trim(), id);
            for (const option of setting.options ?? [])
              assert.ok(
                catalog.settings[id].optionLabels[option].trim(),
                option,
              );
          }
          checked = true;
        },
      },
      http: { route() {} },
    } as unknown as Parameters<typeof plugin>[0]);
    assert.ok(checked);
  });
}
