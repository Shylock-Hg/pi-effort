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

## Release

Create an [npm granular access token](https://docs.npmjs.com/creating-and-viewing-access-tokens/)
with **Read and write (stage only)** access to `pi-extension-effort`. Save it
as the `NPM_TOKEN` secret in the Forgejo repository's Actions settings.

Update `package.json` to a new stable version and merge the change into Forgejo
`main`. Tag that commit with the matching `vX.Y.Z` tag, such as `v0.1.1`, and push
the tag to Forgejo. The [release workflow](.forgejo/workflows/release.yml) stages
the package on npm and prints the stage ID in the job log.

An npm package maintainer publishes the staged version by approving it with 2FA.
Approve it from **Staged Packages** on npm or run `npm stage approve <stage-id>`
with npm CLI 11.15.0 or later.
