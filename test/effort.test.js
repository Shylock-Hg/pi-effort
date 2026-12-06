import assert from "node:assert/strict";
import { test } from "node:test";
import { getBuiltinModel } from "@earendil-works/pi-ai/providers/all";
import effort from "../extensions/effort.ts";

function setupEffort() {
  let handler;
  let level = "low";
  const notifications = [];

  effort({
    registerCommand(name, command) {
      assert.equal(name, "effort");
      handler = command.handler;
    },
    getThinkingLevel: () => level,
    setThinkingLevel(value) {
      level = value;
    },
  });

  return {
    get level() {
      return level;
    },
    notifications,
    run(args, context = {}) {
      return handler(args, {
        model: getBuiltinModel("openai", "gpt-5"),
        hasUI: false,
        ui: {
          notify(message, severity) {
            notifications.push({ message, severity });
          },
        },
        ...context,
      });
    },
  };
}

test("sets a supported effort from the command argument", async () => {
  const command = setupEffort();

  await command.run(" HIGH ");

  assert.equal(command.level, "high");
  assert.deepEqual(command.notifications, [
    { message: "Reasoning effort set to high for gpt-5.", severity: "info" },
  ]);
});

test("rejects an unsupported effort and preserves the current level", async () => {
  const command = setupEffort();

  await command.run("invalid");

  assert.equal(command.level, "low");
  assert.equal(command.notifications.length, 1);
  assert.equal(command.notifications[0].severity, "warning");
  assert.match(command.notifications[0].message, /Effort "invalid" is unavailable for gpt-5/);
});

test("asks for a model when none is active", async () => {
  const command = setupEffort();

  await command.run("high", { model: undefined });

  assert.equal(command.level, "low");
  assert.deepEqual(command.notifications, [
    { message: "Select a model before setting its reasoning effort.", severity: "warning" },
  ]);
});

test("provides usage help when no picker is available", async () => {
  const command = setupEffort();

  await command.run("");

  assert.equal(command.level, "low");
  assert.equal(command.notifications.length, 1);
  assert.equal(command.notifications[0].severity, "warning");
  assert.match(command.notifications[0].message, /^Use \/effort <level>\. Available levels are .*high/);
});
