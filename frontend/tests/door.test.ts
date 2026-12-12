import assert from "node:assert/strict";
import test from "node:test";
import { DoorNode } from "../src/game/nodes/DoorNode.ts";

test("DoorNode: starts closed", () => {
  const door = new DoorNode("TestDoor", { description: "Test door" });
  assert.strictEqual(door.isOpen, false);
  assert.strictEqual(door.description, "Test door");
});

test("DoorNode: toggle opens/closes", () => {
  const door = new DoorNode("TestDoor2", { description: "Test door" });
  assert.strictEqual(door.isOpen, false);
  door.toggle();
  assert.strictEqual(door.isOpen, true);
  door.toggle();
  assert.strictEqual(door.isOpen, false);
});

test("DoorNode: onInteract toggles", () => {
  const door = new DoorNode("TestDoor3", { description: "Test door" });
  assert.strictEqual(door.isOpen, false);
  door.onInteract();
  assert.strictEqual(door.isOpen, true);
  door.onInteract();
  assert.strictEqual(door.isOpen, false);
});

test("DoorNode: open/close work", () => {
  const door = new DoorNode("TestDoor4", { description: "Test door" });
  assert.strictEqual(door.isOpen, false);
  door.open();
  assert.strictEqual(door.isOpen, true);
  door.close();
  assert.strictEqual(door.isOpen, false);
});

test("DoorNode: description stays stable", () => {
  const door = new DoorNode("TestDoor6", { description: "Described" });
  assert.strictEqual(door.description, "Described");
});