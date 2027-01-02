# Model Mascot (`bb-plugin-model-mascot`)

BB shows the selected model’s mascot above the new-thread composer and
in the thread header by default. The mascot follows changes to the model,
provider and thread status (idle, working or error).

In **Settings → Model Mascot**, enable the context card or right rail,
choose a size (`compact`, `medium`, `large`), turn animation on or off,
or add custom `pattern = mascot` mappings.

## Art style

Choose **Settings → Model Mascot → Art style**. The gallery, model mapping
tester and active mascots follow the same selection. Each portrait loads as
an individual transparent WebP for the selected character and mood.

| Style | Setting value | Shipped poses |
| --- | --- | --- |
| Original (full body) | `original` (default) | Idle, animated or still working, error, sitting |
| [Manga portrait](CHARACTERS.md#manga-portraits) | `manga` | Idle, working, error |
| Chibi sticker | `chibi` | Idle, working, error |
| Tarot medallion | `tarot` | Idle, working, error |
| Modern Chinese portrait | `neo-chinese` | Idle, working, error |
| Retro cel anime | `retro-cel` | Idle, working, error |
| Painted storybook | `vanillaware` | Idle, working |
| Retro pixel portrait | `pixel` | Idle, working |
| Daily auto-switch | `daily` | Rotates through all shipped styles once per day (with a same-day switch button in the gallery) |

For [new artwork](CHARACTERS.md#artwork-for-a-new-set), the default is
idle and working. The gallery lists the poses available in each style.
On error, styles without a dedicated reaction use the idle portrait and
retain the thread’s error status.

The sitting easter egg requires dedicated seated artwork. Only the original
full-body style currently has it. It can appear above an empty new-thread
composer on desktop (at least 640 px wide). Typing returns the mascot to
the center. Set the chance with
`bb plugin config model-mascot set perchEasterEggChance 15` (0–100, default 15).

The thread header zooms in on tarot faces. The floating header fades the
shoulders above the label, and the circular avatar centers on the face.
The homepage, card, rail and settings retain the complete medallion.

From the CLI, use `bb plugin config model-mascot set mascotStyle tarot`.
Substitute any setting value in the table, including `retro-cel`.
Inspect the active value with `bb plugin config model-mascot --json`.

## Fast mode

Fast and Ultrafast (`selection.serviceTier` in the plugin SDK) add a
style-specific lightning accessory to the regular GPT and Claude portraits.
The original full-body GPT and Claude keep their dedicated Fast sprites.
Portraits breathe gently while working. Disabling animation or requesting
reduced motion keeps the lightning and the working pose still.

When the first message opens a thread, the composer can report the model
before it confirms the tier.
For the same provider and model, the mascot uses the last known thread
tier or the recent draft tier until the composer supplies one. Choosing
the standard tier takes effect immediately.

## GPT reasoning effects

The GPT mascot shows two companion dragons for Ultra and a gold halo for
Persistent. These follow the same reasoning level as the model label
(`selection.reasoningLevel` in the plugin SDK), independently of Fast.
The dragons indicate the selected mode, not a count of active agents.
The effects appear in the new-thread view, floating header, info sections
and rail. The small circular bar avatar keeps the level in its text label.
Disabling animation or requesting reduced motion keeps the effects still.

## Accessory design

Keep the mode recognizable across styles. Match the placement, line
weight and palette to the silhouette. Leave the face and neckline clear.

| Style | Fast and Ultrafast | Persistent |
| --- | --- | --- |
| Original | Lightning painted into the awakened sprite | Soft gold halo |
| Manga | Ink-outlined arcs with a gap for the orb or book while working | Fine double ring with diamond marks |
| Chibi | Bouncing side flashes with cream edges, stars and impact marks | Thick gold ring with four-point stars |
| Tarot | Paired gold bolts and stars at the edges of the medallion | Midnight blue and gold orbit with compass stars |
| Modern Chinese | Forked gold lightning ending in jade cloud scrolls | Jade ring with gold rims and paired clouds |
| Retro cel anime | Staggered yellow flashes along the hair with coral shadows and plum outlines | Pink and gold ring with four-point stars |
| Painted storybook | Sweeping warm-amber magic arcs and diamond glints with sepia outlines | Antique bronze-and-gold ring with storybook four-point stars |
| Retro pixel portrait | Orthogonal stepped 16-bit pixel bolts and square sparks with indigo-plum selout | Stepped pixel gold ring with 16-bit plus-stars |

For portraits, [the accessories](accessories.tsx) share the character’s
square. Leave the face and eye line fixed. With Fast and Persistent
together, the halo replaces the rear sparks. The front bolts must read
on their own. Ultra keeps its two companions.

Choose [a lightning path](lightning.tsx) for each style and reuse it across
poses. Check both the full artwork and the floating header crop. Keep
the gap between side bolts open throughout the animation. In manga,
the front arc passes behind the working prop.
Give each mode a distinct shape that reads at rest. Animate highlights and sticker movement
only when motion is enabled. Keep decorations out of the pointer and
accessibility paths, and retain the mode in the host controls.

## Included mascots

See the [character guide](CHARACTERS.md) for original colors, signature details, pose direction and tarot assignments.

`claude`, `gpt`, `gemini`, `deepseek`, `qwen`, `kimi`, `glm`, `grok`, and `aina` (fallback for unrecognized models).

## Development

For installation, see the [plugin collection guide](../../README.md#install).
Before adding a character, style, pose or effect, read the
[artwork and release checklist](AGENTS.md). It covers reference alignment,
viewport edges and first-message transitions.

### Adding a portrait style

1. Export the [standard pair](CHARACTERS.md#artwork-for-a-new-set) for each
   character into `assets/`. Register `{ id, label }` in `STYLES` in
   [artwork.ts](artwork.ts) and translate the option in both files in
   [locales](locales/). Only list character IDs in `errorArt`, `seatedArt`
   or `animatedWork` when the corresponding files exist.
2. Choose the lightning in [lightning.tsx](lightning.tsx) and the Persistent
   halo in [accessories.tsx](accessories.tsx). Reuse an existing design if
   it fits. Check the full portrait and the header before adjusting the
   crop in [app.css](app.css).
3. Update the style and accessory tables above. Run the checks below.
   The gallery, renderer and [HTTP routes](server.ts) use the same pose
   and filename rules. The [asset tests](artwork.test.ts) compare available
   artwork, requests and files on disk.

### Maintenance

- [mascots.ts](mascots.ts) matches models and providers. [selection-cache.ts](selection-cache.ts)
  handles gaps between drafts and threads. [use-mascot.ts](use-mascot.ts)
  combines the selection with [settings](settings.ts) and the live status.
- [app.tsx](app.tsx) registers the [homepage](homepage.tsx), [header](thread-header.tsx),
  [thread panels](thread-info.tsx) and [gallery](gallery.tsx).
  [mascot-figure.tsx](mascot-figure.tsx) applies the shared image and mode
  choices. Keep status indicators tied to the thread even when the image
  falls back to idle.

```bash
npm ci
npm run typecheck
npm test
npm run build
```

## Localization

BB supplies the active display language and fallback rules. Put plugin metadata
and declarative settings in `locales/<locale>.json`. Use the SDK translator in
`i18n.ts` and its `useT()` hook for live UI, including settings preview headings.
Slot registration titles are read once by the host.

Keep model names and variant names unchanged across languages. Translate only
the separate reasoning level. The standard depth labels follow BB's
`reasoning-labels` catalog, which is private to the host. Check wording against
that catalog when adding languages. Run `npm test` to check labels, placeholders
and settings coverage.
