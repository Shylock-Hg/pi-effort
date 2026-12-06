import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { getSupportedThinkingLevels } from "@earendil-works/pi-ai";
import {
  DynamicBorder,
  getSelectListTheme,
  keyHint,
  SettingsManager,
  type ExtensionAPI,
  type ExtensionContext,
} from "@earendil-works/pi-coding-agent";
import { Container, matchesKey, SelectList, Text } from "@earendil-works/pi-tui";
import lockfile from "proper-lockfile";
import writeFileAtomic from "write-file-atomic";

type EffortSelection = { value: string | undefined; saveAsDefault: boolean };
type ThinkingLevel = ReturnType<ExtensionAPI["getThinkingLevel"]>;
type Settings = ReturnType<SettingsManager["getSettings"]>;
type FileSettingsState = {
  settingsPaths?: { global?: string };
  storage?: { globalSettingsPath?: string };
  globalSettings: Settings;
  projectSettings: Settings;
  settings: Settings;
};

function getLiveSettingsManager(pi: ExtensionAPI) {
  const prototype = SettingsManager.prototype;
  const getSettings = prototype.getSettings;
  if (typeof pi.getSettings !== "function" || typeof getSettings !== "function"
    || typeof prototype.setModelThinkingLevel !== "function") {
    return undefined;
  }

  // Pi 1.8 delegates this synchronous call to the session's SettingsManager.
  // Capture that instance before restoring the method, with no async work in between.
  let manager: SettingsManager | undefined;
  prototype.getSettings = function (this: SettingsManager) {
    manager = this;
    return getSettings.call(this);
  };
  try {
    pi.getSettings();
    return manager;
  } finally {
    prototype.getSettings = getSettings;
  }
}

async function withSettingsLock(path: string, update: () => void) {
  // Match Pi's settings.json.lock, including before settings.json exists.
  for (let attempt = 1; ; attempt++) {
    let release: () => void;
    try {
      release = lockfile.lockSync(path, { realpath: false });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ELOCKED" || attempt === 10) throw error;
      await delay(20);
      continue;
    }

    try {
      update();
    } finally {
      release();
    }
    return;
  }
}

async function saveModelDefault(manager: SettingsManager, key: string, level: ThinkingLevel) {
  // Pi 1.8 exposes neither the backing file nor a per-entry update on the extension API.
  // Its file-backed manager records the resolved path on both the manager and its store.
  const state = manager as unknown as FileSettingsState;
  const path = state.settingsPaths?.global;
  if (!path || state.storage?.globalSettingsPath !== path
    || !Object.getOwnPropertyDescriptor(state, "globalSettings")?.writable
    || !Object.getOwnPropertyDescriptor(state, "settings")?.writable) {
    throw new Error("This Pi session does not have a supported file-backed settings store");
  }

  await manager.flush();
  mkdirSync(dirname(path), { recursive: true });
  await withSettingsLock(path, () => {
    const settings: unknown = existsSync(path) ? JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, "")) : {};
    if (settings === null || typeof settings !== "object" || Array.isArray(settings)) {
      throw new Error("Expected a settings object in settings.json");
    }
    const levels = "modelThinkingLevels" in settings ? settings.modelThinkingLevels : undefined;
    if (levels != null && (typeof levels !== "object" || Array.isArray(levels))) {
      throw new Error("Expected an object for modelThinkingLevels in settings.json");
    }
    const modelThinkingLevels = { ...levels, [key]: level };
    const updated = { ...settings, modelThinkingLevels };

    const projectLevels = state.projectSettings.modelThinkingLevels;
    const previousDefaults = { ...state.globalSettings.modelThinkingLevels, ...projectLevels };
    const effectiveLevels = { ...modelThinkingLevels, ...projectLevels };
    // Retain runtime values that differ from the previous global and project defaults.
    for (const [model, effectiveLevel] of Object.entries(state.settings.modelThinkingLevels ?? {})) {
      if (effectiveLevel !== previousDefaults[model]) effectiveLevels[model] = effectiveLevel;
    }

    writeFileAtomic.sync(path, JSON.stringify(updated, null, 2));
    // Refresh just the model map. Other effective settings can include SDK overrides.
    state.globalSettings = { ...state.globalSettings, modelThinkingLevels };
    state.settings = { ...state.settings, modelThinkingLevels: effectiveLevels };
  });
}

async function selectEffort(ctx: ExtensionContext, title: string, levels: string[]) {
  if (ctx.mode !== "tui") {
    return { value: await ctx.ui.select(title, levels), saveAsDefault: false };
  }

  return ctx.ui.custom<EffortSelection | undefined>((tui, theme, _keybindings, done) => {
    const list = new SelectList(levels.map((value) => ({ value, label: value })), levels.length, getSelectListTheme());
    list.onSelect = ({ value }) => done({ value, saveAsDefault: false });
    list.onCancel = () => done(undefined);

    const menu = new Container();
    menu.addChild(new DynamicBorder());
    menu.addChild(new Text(theme.fg("accent", title), 1, 0));
    menu.addChild(list);
    menu.addChild(new Text(
      `${keyHint("tui.select.confirm", "select")}  ${theme.fg("dim", "Ctrl+S save as model default")}  ${keyHint("tui.select.cancel", "cancel")}`,
      1,
      0,
    ));
    menu.addChild(new DynamicBorder());

    return {
      render: (width) => menu.render(width),
      invalidate: () => menu.invalidate(),
      handleInput: (data) => {
        if (matchesKey(data, "ctrl+s")) {
          const selected = list.getSelectedItem();
          if (selected) done({ value: selected.value, saveAsDefault: true });
          return;
        }
        if (data === "j" || data === "k") {
          const index = levels.indexOf(list.getSelectedItem()?.value ?? "");
          const next = index + (data === "j" ? 1 : -1);
          list.setSelectedIndex(Math.max(0, Math.min(next, levels.length - 1)));
        } else {
          list.handleInput(data);
        }
        tui.requestRender();
      },
    };
  });
}

export default function effort(pi: ExtensionAPI) {
  pi.registerCommand("effort", {
    description: "Select the active model's reasoning effort",
    handler: async (args, ctx) => {
      const model = ctx.model;
      // Pi can expose a placeholder model before a provider is configured.
      if (!model || (model.provider === "unknown" && model.id === "unknown" && model.api === "unknown")) {
        ctx.ui.notify("Select a model before setting its reasoning effort.", "warning");
        return;
      }

      const levels = getSupportedThinkingLevels(model);
      if (levels.length === 0) {
        ctx.ui.notify(`${model.id} has no available reasoning effort levels.`, "warning");
        return;
      }

      const requested = args.trim().toLowerCase();
      if (!requested && !ctx.hasUI) {
        ctx.ui.notify(`Use /effort <level>. Available levels are ${levels.join(", ")}.`, "warning");
        return;
      }

      const title = `Reasoning effort for ${model.id} (current: ${pi.getThinkingLevel()})`;
      const selection = requested ? { value: requested, saveAsDefault: false } : await selectEffort(ctx, title, levels);
      const selected = selection?.value;
      if (selected === undefined) return;

      if (ctx.model !== model) {
        ctx.ui.notify("The model changed. Run /effort again for the active model.", "warning");
        return;
      }

      const level = levels.find((candidate) => candidate === selected);
      if (!level) {
        ctx.ui.notify(`Effort "${selected}" is unavailable for ${model.id}. Choose ${levels.join(", ")}.`, "warning");
        return;
      }

      if (selection?.saveAsDefault) {
        try {
          const settings = getLiveSettingsManager(pi);
          if (!settings) {
            ctx.ui.notify("Upgrade Pi to save a model's default effort. Use Enter to select a level for this session.", "warning");
            return;
          }

          await saveModelDefault(settings, `${model.provider}/${model.id}`, level);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          ctx.ui.notify(`Could not save the default effort for ${model.id}: ${message}`, "error");
          return;
        }

        if (ctx.model === model) pi.setThinkingLevel(level);
        ctx.ui.notify(`Default reasoning effort for ${model.id} saved as ${level}.`, "info");
        return;
      }

      pi.setThinkingLevel(level);
      ctx.ui.notify(`Reasoning effort set to ${pi.getThinkingLevel()} for ${model.id}.`, "info");
    },
  });
}
