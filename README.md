# pi-extension-effort

`/effort` opens a reasoning effort picker for the active model in the Pi coding
agent. The picker shows the current level and the levels the model supports.

## Install

```sh
pi install npm:pi-extension-effort
```

Or install directly from git:

```sh
pi install https://forgejo.shylockhg.me/shylock/pi-effort.git
```

For a one-off run from a local checkout, use `pi -e ./extensions/effort.ts`.

## Use

- Run `/effort` and choose a level. Press Esc to cancel.
- Run `/effort high` to set a supported level directly.

The selection applies to the current session. When you resume a saved session,
Pi restores its selected level.
