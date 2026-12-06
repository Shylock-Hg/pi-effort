# pi-extension-effort

`/effort` opens a reasoning effort picker for the active model in the Pi coding
agent. The picker shows the current level and the levels the model supports.

## Install

```sh
pi install npm:pi-extension-effort
```

Or install directly from git:

```sh
pi install https://github.com/Shylock-Hg/pi-effort.git
```

For a one-off run from a local checkout, use `pi -e ./extensions/effort.ts`.

## Use

- Run `/effort` and choose a level. Press Esc to cancel.
- Run `/effort high` to set a supported level directly.
- Press Ctrl+S in the prompt editor to reset the active model's effort. Pi uses
  the scoped model's configured effort, the per-model setting, or the global
  default, in that order. With no configured default, Pi uses `medium`, subject
  to the model's supported levels. Older Pi versions may show an upgrade notice
  when you press Ctrl+S. You can still use `/effort` to select a level.

The selection applies to the current session. When you resume a saved session,
Pi restores its selected level.
