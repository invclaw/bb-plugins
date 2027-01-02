---
name: model-routing
description: Inspect and adjust bb-dispatch model routing weights, tiers, and active overlays through `bb model-routing`.
---

# Model Routing (`bb model-routing`)

The `model-routing` plugin reads and updates the `bb-dispatch` YAML configuration (default `~/.config/bb-dispatch/config.yaml`) and surfaces live cooldown and overlay status.

## Commands

- `bb model-routing status [--tier <simple|medium|complex|advisor>] [--json]`
  Show configured routing modes, candidate weights, effective share percentages, active cooldowns, and temporary overlays.
- `bb model-routing set-weight <tier> <alias> <weight> [--sync-tier <tier>] [--no-validate] [--json]`
  Update or add a candidate's weight in a `weighted-load-balance` tier. Setting `0` pauses the candidate.
- `bb model-routing pause <tier> <alias> [--sync-tier <tier>] [--no-validate] [--json]`
  Shortcut to set a candidate's weight to `0`.
- `bb model-routing sync <from-tier> <to-tier> [--no-validate] [--json]`
  Copy one tier's routing mode and candidate weights/list to another tier (for example `bb model-routing sync medium complex`).
- `bb model-routing add <tier> <alias> --provider <id> --model <model> [--reasoning <level>] [--weight <n>] [--sync-tier <tier>] [--no-validate] [--json]`
  Create or update an agent route in `agents.<alias>` and add it to the target tier.
- `bb model-routing undo [--json]`
  Restore the previous `config.yaml` saved by this plugin.

## Notes

- All mutations run `bb-dispatch --dry-run` against the candidate config before touching the live file unless `--no-validate` is passed or `validateOnSave` is disabled in plugin settings.
- Only `defaults.<tier>` is modified; comments, `agents`, `environments`, `fast`, and `failover` stay intact.
