import assert from "node:assert/strict";
import test from "node:test";
import { CollisionWorld } from "../src/game/collision/CollisionWorld.ts";

test("movement is unchanged when there are no obstacles", () => {
  const world = new CollisionWorld();
  const position = { x: 0, z: 0 };

  world.resolve(position, 0.5, { x: 2, z: -1 });

  assert.deepEqual(position, { x: 2, z: -1 });
});

test("movement into a box is blocked on the X axis", () => {
  const world = new CollisionWorld();
  world.addBox(0, 0, 2, 2);
  const position = { x: -2, z: 0 };

  // Player radius 0.5, so the left face is at x = -1.5.
  world.resolve(position, 0.5, { x: 1, z: 0 });

  assert.equal(position.x, -1.5);
  assert.equal(position.z, 0);
});

test("movement into a box is blocked on the Z axis", () => {
  const world = new CollisionWorld();
  world.addBox(0, 0, 2, 2);
  const position = { x: 0, z: -2 };

  world.resolve(position, 0.5, { x: 0, z: 2 });

  // Approaching from -Z, the circle stops at the near face (minZ - radius).
  assert.equal(position.z, -1.5);
  assert.equal(position.x, 0);
});

test("diagonal movement slides along a wall instead of sticking", () => {
  const world = new CollisionWorld();
  world.addBox(0, 0, 2, 2);
  const position = { x: -2, z: -2 };

  // Push into the left face while also moving along it.
  world.resolve(position, 0.5, { x: 0.5, z: 0.5 });

  assert.equal(position.x, -1.5);
  assert.equal(position.z, -1.5);
});

test("a circle cannot cut a corner between two touching boxes", () => {
  const world = new CollisionWorld();
  world.addBox(0, 0, 2, 2);
  world.addBox(2, 0, 2, 2);
  const position = { x: -2, z: 0 };

  world.resolve(position, 0.5, { x: 4, z: 0 });

  // The first box blocks at x = -1.5; no tunnelling through the pair.
  assert.equal(position.x, -1.5);
});

test("an overlapping start position is pushed out when no axis moves", () => {
  const world = new CollisionWorld();
  world.addBox(0, 0, 2, 2);
  const position = { x: 0.2, z: 0 };

  world.resolve(position, 0.25, { x: 0, z: 0 });

  // Nearest side wins; the player ends outside the expanded box.
  assert.ok(Math.abs(position.x) >= 1.25);
});

test("size reports registered obstacles", () => {
  const world = new CollisionWorld();
  assert.equal(world.size, 0);
  world.addBox(0, 0, 1, 1);
  world.addBox(4, 4, 1, 1);
  assert.equal(world.size, 2);
});
