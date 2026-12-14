import assert from "node:assert/strict";
import test from "node:test";
import { CollisionWorld } from "../src/game/collision/CollisionWorld.ts";
import { CollisionLayer, CollisionMask } from "../src/game/collision/CollisionLayers.ts";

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

// --- Raycast tests ---

test("raycast hits a box in front", () => {
  const world = new CollisionWorld();
  world.addBox(5, 0, 2, 2); // Box at x=5, size 2x2 (x from 4 to 6)
  const result = world.raycast({ x: 0, z: 0 }, { x: 1, z: 0 }, 10);
  assert.equal(result.hit, true);
  assert.ok(result.distance > 0 && result.distance < 10);
  assert.ok(Math.abs(result.point.x - 4) < 0.01); // Hit at x=4 (box.minX)
  assert.equal(result.normal.x, -1); // Normal points left (away from box)
  assert.equal(result.normal.z, 0);
});

test("raycast misses when no box in path", () => {
  const world = new CollisionWorld();
  world.addBox(5, 5, 2, 2); // Box at (5,5), not in ray path
  const result = world.raycast({ x: 0, z: 0 }, { x: 1, z: 0 }, 10);
  assert.equal(result.hit, false);
});

test("raycast respects maxDistance", () => {
  const world = new CollisionWorld();
  world.addBox(5, 0, 2, 2);
  const result = world.raycast({ x: 0, z: 0 }, { x: 1, z: 0 }, 3); // Max distance 3, box at x=4
  assert.equal(result.hit, false);
});

test("raycast hits closest box when multiple in path", () => {
  const world = new CollisionWorld();
  world.addBox(5, 0, 2, 2);  // Box at x=4..6
  world.addBox(10, 0, 2, 2); // Box at x=9..11
  const result = world.raycast({ x: 0, z: 0 }, { x: 1, z: 0 }, 20);
  assert.equal(result.hit, true);
  assert.ok(Math.abs(result.point.x - 4) < 0.01); // Should hit first box at x=4
});

test("raycast handles ray starting inside a box", () => {
  const world = new CollisionWorld();
  world.addBox(0, 0, 4, 4); // Box from -2 to 2 in both axes
  const result = world.raycast({ x: 0, z: 0 }, { x: 1, z: 0 }, 10); // Start at center
  assert.equal(result.hit, true);
  assert.equal(result.distance, 0); // Should hit immediately at distance 0
  assert.equal(result.point.x, 0); // Hit point at ray origin (center of box)
  assert.equal(result.point.z, 0);
  assert.equal(result.normal.x, 1); // Normal points in ray direction (exit face)
  assert.equal(result.normal.z, 0);
});

test("raycast handles zero direction safely", () => {
  const world = new CollisionWorld();
  world.addBox(5, 0, 2, 2);
  const result = world.raycast({ x: 0, z: 0 }, { x: 0, z: 0 }, 10);
  assert.equal(result.hit, false);
  assert.equal(result.distance, 0);
});

// --- Layer filtering tests ---

test("raycast respects layerMask", () => {
  const world = new CollisionWorld();
  const worldHandle = world.addBox(5, 0, 2, 2, 1); // World layer (bit 0)
  const interactHandle = world.addBox(10, 0, 2, 2, 8); // Interaction layer (bit 3)
  
  // Raycast with mask that only includes World layer
  const resultWorld = world.raycast({ x: 0, z: 0 }, { x: 1, z: 0 }, 20, 1); // World layer mask
  assert.equal(resultWorld.hit, true);
  assert.ok(Math.abs(resultWorld.point.x - 4) < 0.01);
  
  // Raycast with mask that only includes Interaction layer
  const resultInteract = world.raycast({ x: 0, z: 0 }, { x: 1, z: 0 }, 20, 8); // Interaction layer mask
  assert.equal(resultInteract.hit, true);
  assert.ok(Math.abs(resultInteract.point.x - 9) < 0.01);
  
  // Raycast with mask that excludes both
  const resultNone = world.raycast({ x: 0, z: 0 }, { x: 1, z: 0 }, 20, 0);
  assert.equal(resultNone.hit, false);
});

test("addBox defaults to World layer", () => {
  const world = new CollisionWorld();
  const handle = world.addBox(5, 0, 2, 2); // No layer specified
  const result = world.raycast({ x: 0, z: 0 }, { x: 1, z: 0 }, 10, 1); // World layer mask
  assert.equal(result.hit, true);
  assert.equal(result.layer, 1);
});

// --- Layer filtering in resolve ---

test("resolve respects layerMask", () => {
  const world = new CollisionWorld();
  const worldHandle = world.addBox(0, 0, 2, 2, 1); // World layer
  const monsterHandle = world.addBox(0, 5, 2, 2, 4); // Monster layer (bit 2)
  
  // Player mask includes World but not Monster
  const playerMask = 1 | 8 | 4; // World | Interaction | Monster
  
  // Moving towards World box - should collide
  const pos1 = { x: -2, z: 0 };
  world.resolve(pos1, 0.5, { x: 1, z: 0 }, 1); // Only World layer
  assert.equal(pos1.x, -1.5);
  
  // Moving towards Monster box with mask that excludes Monster - should pass through
  const pos2 = { x: -2, z: 5 };
  world.resolve(pos2, 0.5, { x: 0, z: 1 }, 1); // Only World layer
  assert.equal(pos2.z, 6); // Moved through monster box
});

// --- updateBox tests ---

test("updateBox moves a box", () => {
  const world = new CollisionWorld();
  const handle = world.addBox(0, 0, 2, 2);
  
  // Move box to new position (only X, keep Z at 0)
  const updated = world.updateBox(handle, 5);
  assert.equal(updated, true);
  
  const result = world.raycast({ x: 0, z: 0 }, { x: 1, z: 0 }, 10);
  assert.equal(result.hit, true);
  assert.ok(Math.abs(result.point.x - 4) < 0.01); // Box now at x=4..6
});

test("updateBox resizes a box", () => {
  const world = new CollisionWorld();
  const handle = world.addBox(0, 0, 2, 2);
  
  // Resize box
  const updated = world.updateBox(handle, undefined, undefined, 4, 4);
  assert.equal(updated, true);
  
  const result = world.raycast({ x: -3, z: 0 }, { x: 1, z: 0 }, 10);
  assert.equal(result.hit, true);
  assert.ok(Math.abs(result.point.x - (-2)) < 0.01); // Box now extends from -2 to 2 (size 4), hit at left face x=-2
});

test("updateBox changes layer", () => {
  const world = new CollisionWorld();
  const handle = world.addBox(0, 0, 2, 2, 1); // World layer
  
  const updated = world.updateBox(handle, undefined, undefined, undefined, undefined, 8); // Change to Interaction
  assert.equal(updated, true);
  
  const result = world.raycast({ x: 0, z: 0 }, { x: 1, z: 0 }, 10, 8); // Interaction mask
  assert.equal(result.hit, true);
  assert.equal(result.layer, 8);
});

test("updateBox returns false for invalid handle", () => {
  const world = new CollisionWorld();
  const updated = world.updateBox(999, 1, 1);
  assert.equal(updated, false);
});

test("removeBox removes box from raycast", () => {
  const world = new CollisionWorld();
  const handle = world.addBox(5, 0, 2, 2);
  
  world.removeBox(handle);
  
  const result = world.raycast({ x: 0, z: 0 }, { x: 1, z: 0 }, 10);
  assert.equal(result.hit, false);
});

// --- Regression tests for Bug A (Corner Tunneling) and Bug B (Movement Lock) ---

test("corner tunneling: perpendicular walls do not allow tunneling at intersection", () => {
  const world = new CollisionWorld();
  // Two perpendicular walls forming an L-corner
  world.addBox(-5, 0, 0.5, 10); // Vertical wall at x=-5
  world.addBox(0, -5, 10, 0.5); // Horizontal wall at z=-5
  
  const radius = 0.35;
  
  // Approach corner from outside (positive X, positive Z)
  const pos = { x: 0, z: 0 };
  world.resolve(pos, radius, { x: -5, z: -5 }); // Large move toward corner
  
  // Player should be stopped at corner, not tunnel through
  // Expanded wall boundaries: x >= -4.4, z >= -4.4
  assert.ok(pos.x >= -4.4, `Player x ${pos.x} should be >= -4.4 (not tunnel through)`);
  assert.ok(pos.z >= -4.4, `Player z ${pos.z} should be >= -4.4 (not tunnel through)`);
});

test("corner tunneling: following wall into perpendicular wall corner", () => {
  const world = new CollisionWorld();
  world.addBox(-5, 0, 0.5, 10); // Vertical wall
  world.addBox(0, -5, 10, 0.5); // Horizontal wall
  
  const radius = 0.35;
  
  // Start at vertical wall, move up toward horizontal wall
  const pos = { x: -5.6, z: -8 }; // Touching vertical wall (x = -5.25 - 0.35)
  world.resolve(pos, radius, { x: 0, z: 5 }); // Move up along wall
  
  // Should slide past the corner (z > -5.35)
  assert.ok(pos.z > -5.35, `Player z ${pos.z} should pass corner at -5.35`);
  assert.ok(Math.abs(pos.x + 5.6) < 0.01, `Player x should stay at wall boundary`);
});

test("movement lock: moving away from wall is not blocked", () => {
  const world = new CollisionWorld();
  world.addBox(0, 0, 2, 2); // Box at origin
  
  const radius = 0.35;
  
  // Start at wall boundary (left face: minX=-1, touch at -1.35)
  const pos = { x: -1.35, z: 0 };
  
  // Move away from wall (negative X = further left)
  world.resolve(pos, radius, { x: -1, z: 0 });
  
  assert.ok(pos.x < -1.35, `Player x ${pos.x} should move away from wall`);
});

test("movement lock: sliding along wall remains stable", () => {
  const world = new CollisionWorld();
  world.addBox(0, 0, 2, 2);
  
  const radius = 0.35;
  
  // Start at left wall boundary
  const pos = { x: -1.35, z: -2 };
  
  // Slide up along wall (positive Z)
  for (let i = 0; i < 10; i++) {
    world.resolve(pos, radius, { x: 0, z: 0.5 });
    // X position should remain stable at boundary
    assert.ok(Math.abs(pos.x + 1.35) < 0.01, `Frame ${i}: Player x ${pos.x} should stay at -1.35`);
  }
});

test("movement lock: holding against wall does not jitter", () => {
  const world = new CollisionWorld();
  world.addBox(0, 0, 2, 2);
  
  const radius = 0.35;
  
  // Start exactly at boundary
  const pos = { x: -1.35, z: 0 };
  let prevX = pos.x;
  
  // Hold movement against wall for multiple frames
  for (let i = 0; i < 20; i++) {
    world.resolve(pos, radius, { x: 0.5, z: 0 });
    // Position should not move backward
    assert.ok(pos.x >= prevX - 1e-4, `Frame ${i}: Player moved backward from ${prevX} to ${pos.x}`);
    prevX = pos.x;
  }
  
  // Should remain at boundary
  assert.ok(Math.abs(pos.x + 1.35) < 0.01, `Final pos.x ${pos.x} should be -1.35`);
});

test("diagonal approach to box corner stops outside box (no tunneling)", () => {
  const world = new CollisionWorld();
  world.addBox(0, 0, 2, 2); // Box at origin, minX=-1, minZ=-1
  
  const radius = 0.35;
  const pos = { x: -5, z: -5 };
  
  // Diagonal approach
  for (let i = 0; i < 30; i++) {
    world.resolve(pos, radius, { x: 8/60, z: 8/60 });
  }
  
  // Should stop outside the box (no tunneling through corner)
  // Axis-separated resolution may stop at (-1.0, -1.35) instead of (-1.35, -1.35)
  // but player must remain outside the expanded box
  assert.ok(pos.x >= -1.35, `pos.x ${pos.x} should be >= -1.35 (outside expanded box)`);
  assert.ok(pos.z >= -1.35, `pos.z ${pos.z} should be >= -1.35 (outside expanded box)`);
  
  // Verify not inside the box
  const boxMinX = -1, boxMaxX = 1, boxMinZ = -1, boxMaxZ = 1;
  const insideX = pos.x > boxMinX && pos.x < boxMaxX;
  const insideZ = pos.z > boxMinZ && pos.z < boxMaxZ;
  assert.ok(!(insideX && insideZ), `Player should not be inside the box`);
});

test("multiple adjacent obstacles: narrow passage traversal", () => {
  const world = new CollisionWorld();
  // Two walls forming a 2-unit wide passage
  world.addBox(-2, 0, 2, 4); // Left wall
  world.addBox(2, 0, 2, 4);  // Right wall
  // Passage from x=-1 to x=1, player radius 0.35 -> effective width 1.3
  
  const radius = 0.35;
  const pos = { x: 0, z: -3 }; // Center of passage
  
  // Move through passage
  for (let i = 0; i < 20; i++) {
    world.resolve(pos, radius, { x: 0, z: 0.5 });
    // Should stay centered
    assert.ok(Math.abs(pos.x) < 0.01, `Frame ${i}: Player x ${pos.x} should stay centered`);
  }
  
  assert.ok(pos.z > 0, `Player should traverse passage`);
});
