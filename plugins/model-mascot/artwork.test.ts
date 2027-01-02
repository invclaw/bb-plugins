import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import plugin from "./server.js";
import {
  DEPTH_ART,
  STYLES,
  depthEffect,
  readMascotStyle,
  resolveThreadStatus,
  mascotImage,
  mascotPoses,
  styleAssets,
} from "./artwork.js";
import { MASCOT_BY_ID, MASCOT_CATALOG } from "./mascots.js";

const pair = { id: "sample", label: "Two poses" };

test("a new portrait set needs only idle and working, including after an error or tier change", () => {
  assert.deepEqual(mascotPoses(pair), ["idle", "working"]);
  const files = Array.from(styleAssets(pair), ({ file }) => file).sort();
  assert.deepEqual(
    files,
    MASCOT_CATALOG.flatMap(({ id }) => [`sample-${id}.webp`, `sample-${id}-working.webp`]).sort(),
  );
  for (const { id } of MASCOT_CATALOG) {
    for (const serviceTier of ["default", "fast", "ultrafast"]) {
      const options = { serviceTier, animate: true };
      const failed = mascotImage(pair, id, "error", options);
      assert.equal(failed.file, `sample-${id}.webp`);
      assert.equal(failed.pose, "idle");
      assert.equal(mascotImage(pair, id, "sitting", options).file, failed.file);
      const retry = mascotImage(pair, id, "working", options);
      assert.equal(retry.file, `sample-${id}-working.webp`);
      const lightning = serviceTier !== "default" && (id === "gpt" || id === "claude");
      assert.equal(failed.lightning, lightning);
      assert.equal(retry.lightning, lightning);
    }
  }
});

test("commissioning one reaction adds only that character's pose and route", () => {
  const custom = { ...pair, errorArt: ["claude"] as const };
  assert.deepEqual(mascotPoses(custom), ["idle", "working", "error"]);
  assert.deepEqual(mascotPoses(custom, "gpt"), ["idle", "working"]);
  assert.equal(mascotImage(custom, "gpt", "error").file, "sample-gpt.webp");
  assert.equal(mascotImage(custom, "claude", "error").file, "sample-claude-error.webp");
  assert.deepEqual(
    Array.from(styleAssets(custom), ({ file }) => file).filter((file) =>
      file.endsWith("-error.webp"),
    ),
    ["sample-claude-error.webp"],
  );
});

test("a seated pose only enables the easter egg for its own character", () => {
  const custom = { ...pair, seatedArt: ["gpt"] as const };
  assert.deepEqual(mascotPoses(custom), ["idle", "working", "sitting"]);
  assert.deepEqual(mascotPoses(custom, "claude"), ["idle", "working"]);
  assert.equal(mascotImage(custom, "claude", "sitting").file, "sample-claude.webp");
  assert.equal(mascotImage(custom, "gpt", "sitting").file, "sample-gpt-sitting.webp");
  assert.deepEqual(
    Array.from(styleAssets(custom), ({ file }) => file).filter((file) =>
      file.endsWith("-sitting.webp"),
    ),
    ["sample-gpt-sitting.webp"],
  );
});

test("thread status prioritizes ongoing work over stale errors", () => {
  assert.equal(resolveThreadStatus(undefined, undefined, false), "idle");
  assert.equal(resolveThreadStatus("idle", "idle", false), "idle");
  assert.equal(resolveThreadStatus("error", "idle", false), "error");
  assert.equal(resolveThreadStatus("idle", "error", false), "error");
  assert.equal(resolveThreadStatus("error", "error", true), "working");
  assert.equal(resolveThreadStatus("idle", "provisioning", false), "working");
  for (const busy of ["active", "starting"]) {
    assert.equal(resolveThreadStatus(busy, "error", false), "working");
    assert.equal(resolveThreadStatus("error", busy, false), "working");
  }
});

test("existing full-body sprites retain seated, animated and painted Fast variants", () => {
  const original = readMascotStyle("original");
  for (const value of [undefined, null, "unknown", 123]) {
    assert.equal(readMascotStyle(value).id, "original");
  }
  for (const { id } of MASCOT_CATALOG) {
    for (const serviceTier of [undefined, "default", "flex", "fast", "ultrafast"]) {
      const fast =
        (id === "gpt" || id === "claude") &&
        (serviceTier === "fast" || serviceTier === "ultrafast");
      const base = fast ? `${id}-fast` : id;
      const options = { serviceTier, animate: true };
      assert.equal(mascotImage(original, id, "idle", options).file, base + ".webp");
      assert.equal(
        mascotImage(original, id, "working", { serviceTier }).file,
        base + "-working.webp",
      );
      const work = mascotImage(original, id, "working", options);
      assert.equal(work.lightning, false);
      if (original.animatedWork?.includes(id)) assert.equal(work.file, base + "-working-anim.webp");
      if (mascotPoses(original, id).includes("sitting")) {
        assert.equal(mascotImage(original, id, "sitting", options).file, base + "-sitting.webp");
      }
    }
  }
});

test("reasoning effects require GPT and a supported depth", () => {
  const { gpt, claude } = MASCOT_BY_ID;
  assert.equal(depthEffect(gpt, "ultra"), "ultra");
  assert.equal(depthEffect(gpt, "persistent"), "persistent");
  for (const level of ["high", "ultracode", "max", null]) {
    assert.equal(depthEffect(gpt, level), null);
  }
  assert.equal(depthEffect(claude, "ultra"), null);
  assert.equal(depthEffect(null, "persistent"), null);
});

test("every shipped WebP has one local route and every selectable pose is served", async () => {
  const routes = new Map<string, () => Response>();
  plugin({
    settings: {
      define({ mascotStyle }: { mascotStyle: { options: string[]; default: string } }) {
        assert.deepEqual(
          mascotStyle.options,
          STYLES.map((style) => style.id),
        );
        assert.equal(mascotStyle.default, "original");
      },
    },
    http: {
      route(method: string, path: string, handler: () => Response, options: { auth: string }) {
        assert.equal(method, "GET");
        assert.equal(options.auth, "local");
        assert.ok(!routes.has(path), "duplicate route: " + path);
        routes.set(path, handler);
      },
    },
  } as unknown as Parameters<typeof plugin>[0]);

  const dir = join(import.meta.dirname, "assets");
  const disk = readdirSync(dir).filter((file) => file.endsWith(".webp"));
  assert.deepEqual([...routes.keys()].sort(), disk.map((file) => "/assets/" + file).sort());
  const used = new Set<string>(Object.values(DEPTH_ART));
  const portraits = new Set<string>();
  for (const style of STYLES) {
    assert.equal(readMascotStyle(style.id).id, style.id);
    for (const { id } of MASCOT_CATALOG) {
      for (const pose of mascotPoses(style, id)) {
        const standard = mascotImage(style, id, pose);
        assert.equal(standard.pose, pose);
        for (const animate of [true, false]) {
          const regular = mascotImage(style, id, pose, { animate });
          for (const serviceTier of ["default", "fast", "ultrafast"]) {
            const { file } = mascotImage(style, id, pose, { serviceTier, animate });
            if (style.id !== "original") assert.equal(file, regular.file);
            used.add(file);
          }
        }
        if (style.id !== "original") {
          const digest = createHash("sha256")
            .update(readFileSync(join(dir, standard.file)))
            .digest("hex");
          assert.ok(!portraits.has(digest), "duplicate artwork: " + standard.file);
          portraits.add(digest);
        }
      }
    }
  }
  assert.deepEqual([...used].sort(), disk.sort());
  for (const file of used) {
    const get = routes.get("/assets/" + file);
    assert.ok(get, file);
    const response = get();
    assert.equal(response.status, 200, file);
    assert.equal(response.headers.get("content-type"), "image/webp");
    const bytes = Buffer.from(await response.arrayBuffer());
    assert.equal(bytes.toString("ascii", 8, 12), "WEBP", file);
    assert.ok(bytes.equals(readFileSync(join(dir, file))), file);
  }
});
