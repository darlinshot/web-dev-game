import assert from "node:assert/strict";
import test from "node:test";
import { LightSwitchNode } from "../src/game/nodes/LightSwitchNode.ts";

test("LightSwitchNode: starts off", () => {
  const switchNode = new LightSwitchNode("TestSwitch", {
    description: "Test switch",
    light: { kind: "directional", color: 0xffffff, intensity: 1 } as any,
  });
  assert.strictEqual(switchNode.isOn, false);
  assert.strictEqual(switchNode.description, "Test switch");
});

test("LightSwitchNode: toggle flips state", () => {
  const switchNode = new LightSwitchNode("TestSwitch2", {
    description: "Test switch",
    light: { kind: "directional", color: 0xffffff, intensity: 1 } as any,
  });
  assert.strictEqual(switchNode.isOn, false);
  switchNode.toggle();
  assert.strictEqual(switchNode.isOn, true);
  switchNode.toggle();
  assert.strictEqual(switchNode.isOn, false);
});

test("LightSwitchNode: interact() toggles", () => {
  const switchNode = new LightSwitchNode("TestSwitch3", {
    description: "Test switch",
    light: { kind: "directional", color: 0xffffff, intensity: 1 } as any,
  });
  assert.strictEqual(switchNode.isOn, false);
  switchNode.interact();
  assert.strictEqual(switchNode.isOn, true);
  switchNode.interact();
  assert.strictEqual(switchNode.isOn, false);
});

test("LightSwitchNode: description stays stable", () => {
  const switchNode = new LightSwitchNode("TestSwitch4", {
    description: "Described",
    light: { kind: "directional", color: 0xffffff, intensity: 1 } as any,
  });
  assert.strictEqual(switchNode.description, "Described");
});