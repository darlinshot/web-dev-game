import assert from "node:assert/strict";
import test from "node:test";
import { DoorCollider } from "../src/game/nodes/ColliderNodes.ts";
import { DoorNode } from "../src/game/nodes/DoorNode.ts";
import { InteractionSystem } from "../src/game/nodes/InteractionSystem.ts";

test("DoorCollider open/close toggles collision (sensor) state", () => {
  const collider = new DoorCollider("TestDoorCollider", 0.93, 2.2, 0.05);

  assert.strictEqual(collider.canCollide, true);

  collider.canCollide = false;
  assert.strictEqual(collider.canCollide, false);

  collider.canCollide = true;
  assert.strictEqual(collider.canCollide, true);
});

test("DoorNode open/close and interact toggle open state", () => {
  const door = new DoorNode("TestDoor", { description: "Test door" });

  assert.strictEqual(door.isOpen, false);

  door.open();
  assert.strictEqual(door.isOpen, true);

  door.close();
  assert.strictEqual(door.isOpen, false);

  door.interact();
  assert.strictEqual(door.isOpen, true);

  door.interact();
  assert.strictEqual(door.isOpen, false);
});

test("InteractionSystem accepts an excluded collider and starts idle", () => {
  const onTargetChange = () => {};
  const system = new InteractionSystem(onTargetChange, {
    maxRange: 3,
    excludedCollider: null,
  });

  assert.strictEqual(system.isInteracting(), false);
  assert.strictEqual(system.currentTarget, null);
  const progress = system.getInteractionProgress();
  assert.strictEqual(progress.target, null);
  assert.strictEqual(progress.progress, 0);
  assert.strictEqual(progress.isInteracting, false);
});
