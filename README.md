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

For a one-off run from a local checkout, install dependencies and load the extension:

```sh
npm install --legacy-peer-deps
pi -e ./extensions/effort.ts
```

## Use

- Run `/effort` and press Enter to apply the highlighted level for this session.
  Press Ctrl+S in the picker to apply it and save it as the default for the
  active model. Press Esc to cancel.
- Run `/effort high` to set a supported level directly.

Ctrl+S saves to Pi's global `modelThinkingLevels` settings under the model's
`provider/modelId`. On later model switches, a trusted project's per-model
override takes precedence over the global default. Older Pi versions may require
an upgrade to save defaults. When you resume a saved session, Pi restores its
selected level.

SDK-hosted sessions need Pi's file-backed settings manager to save defaults.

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
