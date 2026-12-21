import test from "node:test";
import assert from "node:assert/strict";
import { Node } from "../src/game/core/Node.ts";
import { Node3D } from "../src/game/core/Node3D.ts";
import { World } from "../src/game/core/World.ts";
import { InteractableNode } from "../src/game/nodes/Interactable.ts";

/** Minimal World shell for registration tests; no renderer or Rapier world is started. */
function createWorldShell(): World {
  const world = Object.create(World.prototype) as World;
  Object.assign(world, {
    groups: new Map<string, Set<Node>>(),
    colliderOwners: new Map<number, Node>(),
  });
  return world;
}

/** Narrow view of the cached registration world used by InteractableNode. */
interface InteractableInternals {
  registeredWorld: World | null;
}

test("destroying a Node3D detaches its Object3D from the scene graph", () => {
  const parent = new Node3D("Parent");
  const child = new Node3D("Child");
  parent.addChild(child);

  assert.equal(child.object3d.parent, parent.object3d);
  assert.ok(parent.object3d.children.includes(child.object3d));

  child.destroy();

  assert.equal(child.object3d.parent, null);
  assert.equal(parent.object3d.children.includes(child.object3d), false);
});

test("destroying an InteractableNode unregisters its collider owner and group", () => {
  const world = createWorldShell();
  const interactable = new InteractableNode("TestInteractable", { description: "Test" });
  const internals = interactable as unknown as InteractableInternals;
  internals.registeredWorld = world;

  interactable.registerCollisionHandle(42);
  world.registerGroup("interactables", interactable);

  assert.equal(world.getColliderOwner(42), interactable);
  assert.equal(world.getGroup("interactables").length, 1);

  interactable.destroy();

  // Node.destroy() clears _parent before onDestroy(); registrations must still be removed.
  assert.equal(world.getColliderOwner(42), null);
  assert.equal(world.getGroup("interactables").length, 0);
});
