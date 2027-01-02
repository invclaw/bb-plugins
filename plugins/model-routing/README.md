# Model Routing (`bb-plugin-model-routing`)

Community plugin for **aina** / **bb** that shows live `bb-dispatch` model routing weights right in the sidebar footer (next to Account Limits) and lets you adjust them safely with pre-save dry-run validation.

## Features

- **Sidebar footer popover**: inspect `simple`, `medium`, `complex`, and `advisor` dispatch ratios at a glance without leaving the current thread.
- **Visual share bar & candidate controls**: live proportional bar, `-` / `+` / numeric weight editing, one-click pause (`0`) with remembered weight resume, quick chips for unused configured agents, native BB Agent/Model/Reasoning picker (`experimental_ProviderModelPicker`) to add any installed provider/model directly, and mode switching (`weighted-load-balance`, `load-balance`, `fallback`).
- **Linked `medium` & `complex` editing**: automatically links `medium` and `complex` when they match, or syncs one tier to the other in a single click.
- **Safe writes & validation**: surgically updates `defaults.<tier>` and newly added `agents.<alias>` routes in `config.yaml` (preserving comments and other sections), guards against concurrent edits via content hashing, runs `bb-dispatch --dry-run` on a temporary copy before touching the live config, and keeps a one-click undo buffer.
- **Live health awareness**: reads active cooldowns from `~/.cache/bb-dispatch/ledger.json` and active temporary overlays from `~/.config/bb-dispatch/overlays/`.
- **CLI parity**: `bb model-routing status`, `add`, `set-weight`, `pause`, `sync`, and `undo`.

## Settings

| Setting | Default | Purpose |
|---|---|---|
| `configPath` | `~/.config/bb-dispatch/config.yaml` | `bb-dispatch` main YAML config |
| `ledgerPath` | `~/.cache/bb-dispatch/ledger.json` | Run ledger used for cooldown badges |
| `overlaysDir` | `~/.config/bb-dispatch/overlays` | Active temporary routing overlays |
| `dispatchCommand` | `bb-dispatch` | Binary used for pre-save `--dry-run` validation |
| `validateOnSave` | `true` | Run `bb-dispatch --dry-run` before overwriting `config.yaml` |

## Development

```sh
npm install --no-audit --no-fund --legacy-peer-deps
npm run typecheck
npm test
bb plugin build .
```
