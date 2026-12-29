# Thread Status Indicators (`bb-plugin-thread-status-indicators`)

Optional third-party BB plugin that overlays two sidebar thread status glyphs onto `thread-list` rows without modifying core or `plugins/thread-list`:

- **Unread while working**: draws an envelope inside a spinning ring (`Thread working with unread replies`) when a working thread (active runtime, workflow, background agent/command, plan mode, or collapsed working child) also has unread replies or an unread side chat.
- **Collapsed child-only working**: draws a shining child-threads icon (`Child threads working`) on a collapsed parent row when only hidden descendants are working.

Higher-priority native indicators (`unread-error`, `waiting-for-input`, `working-draft`, `queued-failed`, and plugin `rowStatus`) are never overridden.

## Settings

- **Show envelope ring when a working thread has unread replies** (`showUnreadWorking`, default `true`)
- **Show child-working indicator on collapsed parent rows** (`showChildWorking`, default `true`)

## Development

```bash
npm install
npm run typecheck
npm test
bb plugin build .
bb plugin install . --yes
```
