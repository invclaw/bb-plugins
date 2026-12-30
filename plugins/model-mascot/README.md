# Model Mascot (`bb-plugin-model-mascot`)

Display chibi (Q-version) model mascots in BB based on the selected or active model/provider:

- **Above the new-thread composer** (floating, borderless, updates live as you switch providers or models)
- **In the thread context card** (right-side card beside wide conversations, with live `思考中` / `待命` / `出错` status and gentle running animation)
- Optional switches in **Settings → Model Mascot** for right thread rail, size (`compact` / `medium` / `large`), running animation, and custom `pattern = mascot` mappings.

## Fast mode

GPT and Claude switch to lightning artwork when the current composer selects
Fast or Ultrafast (`selection.serviceTier` in the plugin SDK). When the first message opens a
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

## Included mascots

`claude`, `gpt`, `gemini`, `deepseek`, `qwen`, `kimi`, `glm`, `grok` (all head-size-normalized 512×512 transparent WebP assets).

## Development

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
