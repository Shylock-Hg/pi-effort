import { getSupportedThinkingLevels } from "@earendil-works/pi-ai";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function effort(pi: ExtensionAPI) {
  pi.registerCommand("effort", {
    description: "Select the active model's reasoning effort",
    handler: async (args, ctx) => {
      const model = ctx.model;
      if (!model) {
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

      const selected = requested || await ctx.ui.select(
        `Reasoning effort for ${model.id} (current: ${pi.getThinkingLevel()})`,
        levels,
      );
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

      pi.setThinkingLevel(level);
      ctx.ui.notify(`Reasoning effort set to ${pi.getThinkingLevel()} for ${model.id}.`, "info");
    },
  });
}
