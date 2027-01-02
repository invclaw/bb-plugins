# Model Mascot (`bb-plugin-model-mascot`)

Display model mascots in BB based on the selected or active model/provider:

- **Above the new-thread composer** (floating, borderless, updates live as you switch providers or models)
- **In the thread context card** (right-side card beside wide conversations, with live `思考中` / `待命` / `出错` status and gentle running animation)
- Optional switches in **Settings → Model Mascot** for right thread rail, size (`compact` / `medium` / `large`), running animation, and custom `pattern = mascot` mappings.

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

For [new artwork](CHARACTERS.md#artwork-for-a-new-set), the default is
idle and working. The gallery lists the poses available in each style.
On error, styles without a dedicated reaction use the idle portrait and
retain the thread’s error status. Fast and Ultrafast share the same
portrait and add a style-specific lightning accessory on supported models.

The sitting easter egg requires dedicated seated artwork. Only the original
full-body style currently has it. It can appear above an empty new-thread
composer on desktop (at least 640 px wide). Typing returns the mascot to
the center. Set the chance with
`bb plugin config model-mascot set perchEasterEggChance 15` (0–100, default 15).

The thread header zooms in on tarot faces. The floating header fades the
shoulders above the label, and the circular avatar centers on the face.
The homepage, card, rail and settings retain the complete medallion.

Portraits breathe gently while working. Fast and Ultrafast add lightning
to GPT and Claude portraits. Each style sets the path of the charge. Disabling
animation or requesting reduced motion keeps the arcs still. The original
full-body style keeps its animated WebPs and awakened artwork.

From the CLI, use `bb plugin config model-mascot set mascotStyle tarot`.
Substitute any setting value in the table, including `retro-cel`.
Inspect the active value with `bb plugin config model-mascot --json`.

## Fast mode

The original full-body GPT and Claude still switch to dedicated lightning
sprites when the composer selects Fast or Ultrafast (`selection.serviceTier`
in the plugin SDK). When the first message opens a
thread, the composer can report the model before it confirms the tier.
For the same provider and model, the mascot uses the last known thread
tier or the recent draft tier until the composer supplies one. Choosing
the standard tier takes effect immediately. Reduced motion uses a still
working pose.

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

Before adding a character, style, pose or effect, read the [artwork and release checklist](AGENTS.md). It covers reference alignment, viewport edges and first-message transitions.

```bash
npm install
npm run typecheck
npm test
bb plugin build .
bb plugin install . --yes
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
