import assert from "node:assert/strict";
import test from "node:test";
import { InteractionSystem } from "../src/game/InteractionSystem.ts";

test("InteractionSystem constructable with number range", () => {
  const system = new InteractionSystem(50);
  assert.ok(system instanceof InteractionSystem);
});

test("InteractionSystem constructable with callback", () => {
  const system = new InteractionSystem(() => {});
  assert.ok(system instanceof InteractionSystem);
});

test("InteractionSystem probe runs", () => {
  const system = new InteractionSystem(100);
  system.probe(); // should not throw
});

test("InteractionSystem has targetChanged signal", () => {
  const system = new InteractionSystem(100);
  assert.ok(system.targetChanged !== undefined);
});