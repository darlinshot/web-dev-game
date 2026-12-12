import assert from "node:assert/strict";
import test from "node:test";
import { PlayerInput } from "../src/game/input/PlayerInput.ts";
import type { IntentSource } from "../src/game/input/PlayerInput.ts";

class FakeSource implements IntentSource {
  readonly down = new Set<string>();
  readonly pressed = new Set<string>();
  readonly released = new Set<string>();

  isDown(code: string): boolean {
    return this.down.has(code);
  }

  wasPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  wasReleased(code: string): boolean {
    return this.released.has(code);
  }
}

test("default bindings map keys to intents", () => {
  const source = new FakeSource();
  const input = new PlayerInput(source);

  source.down.add("KeyE");
  assert.equal(input.isActive("interact"), true);
  assert.equal(input.isActive("hide"), false);

  source.down.add("KeyC");
  assert.equal(input.isActive("hide"), true);

  source.down.add("Escape");
  assert.equal(input.isActive("cancel"), true);
});

test("sprint activates from either shift key", () => {
  const source = new FakeSource();
  const input = new PlayerInput(source);

  source.down.add("ShiftLeft");
  assert.equal(input.isActive("sprint"), true);

  source.down.delete("ShiftLeft");
  assert.equal(input.isActive("sprint"), false);
  source.down.add("ShiftRight");
  assert.equal(input.isActive("sprint"), true);
});

test("edge queries report pressed and released keys", () => {
  const source = new FakeSource();
  const input = new PlayerInput(source);

  source.pressed.add("KeyE");
  assert.equal(input.wasPressed("interact"), true);
  assert.equal(input.wasPressed("hide"), false);

  source.pressed.clear();
  source.released.add("KeyE");
  assert.equal(input.wasReleased("interact"), true);
});

test("custom bindings override only the given intent", () => {
  const source = new FakeSource();
  const input = new PlayerInput(source, {
    bindings: { hide: ["KeyH"] },
  });

  source.down.add("KeyH");
  assert.equal(input.isActive("hide"), true);

  source.down.clear();
  source.down.add("KeyC");
  assert.equal(input.isActive("hide"), false);

  // Non-overridden intents keep their defaults.
  source.down.add("KeyE");
  assert.equal(input.isActive("interact"), true);
});

test("readMove produces cardinal movement from WASD and arrows", () => {
  const source = new FakeSource();
  const input = new PlayerInput(source);
  const out = { x: 0, y: 0 };

  source.down.add("KeyW");
  input.readMove(out);
  assert.deepEqual(out, { x: 0, y: 1 });

  source.down.clear();
  source.down.add("ArrowRight");
  input.readMove(out);
  assert.deepEqual(out, { x: 1, y: 0 });
});

test("readMove normalizes diagonal movement", () => {
  const source = new FakeSource();
  const input = new PlayerInput(source);
  const out = { x: 0, y: 0 };

  source.down.add("KeyW");
  source.down.add("KeyD");
  input.readMove(out);

  const expected = Math.SQRT1_2;
  assert.ok(Math.abs(out.x - expected) < 1e-9);
  assert.ok(Math.abs(out.y - expected) < 1e-9);
});

test("readMove cancels opposing keys", () => {
  const source = new FakeSource();
  const input = new PlayerInput(source);
  const out = { x: 0, y: 0 };

  source.down.add("KeyW");
  source.down.add("KeyS");
  input.readMove(out);
  assert.deepEqual(out, { x: 0, y: 0 });
});
