import assert from "node:assert/strict";
import test from "node:test";
import { InputMapper, DEFAULT_INTENT_BINDINGS_CONFIG, DEFAULT_MOVEMENT_BINDINGS, VALID_KEY_CODES } from "../src/game/input/InputMapper.ts";

test("InputMapper initial state has defaults", () => {
  const mapper = new InputMapper();

  const intents = mapper.getIntentBindings();
  assert.deepEqual(intents.interact, ["KeyE"]);
  assert.deepEqual(intents.sprint, ["ShiftLeft", "ShiftRight"]);
  assert.deepEqual(intents.hide, ["KeyC"]);
  assert.deepEqual(intents.cancel, ["Escape"]);

  const movement = mapper.getMovementBindings();
  assert.deepEqual(movement.left, ["KeyA", "ArrowLeft"]);
  assert.deepEqual(movement.right, ["KeyD", "ArrowRight"]);
  assert.deepEqual(movement.forward, ["KeyW", "ArrowUp"]);
  assert.deepEqual(movement.backward, ["KeyS", "ArrowDown"]);
});

test("InputMapper toConfig returns serializable config", () => {
  const mapper = new InputMapper();
  const config = mapper.toConfig();

  assert.ok(config.intents);
  assert.ok(config.movement);
  assert.deepEqual(config.intents.interact, ["KeyE"]);
  assert.deepEqual(config.movement.left, ["KeyA", "ArrowLeft"]);
});

test("InputMapper fromConfig restores bindings", () => {
  const mapper = new InputMapper();
  mapper.setBinding("interact", ["KeyF"]);
  mapper.setMovementBinding("left", ["KeyQ"]);

  const config = mapper.toConfig();

  const mapper2 = new InputMapper();
  mapper2.fromConfig(config);

  assert.deepEqual(mapper2.getIntentBindings().interact, ["KeyF"]);
  assert.deepEqual(mapper2.getMovementBindings().left, ["KeyQ"]);
});

test("InputMapper fromConfig with partial config preserves other bindings", () => {
  const mapper = new InputMapper();
  mapper.fromConfig({
    intents: { interact: ["KeyF"] },
  });

  assert.deepEqual(mapper.getIntentBindings().interact, ["KeyF"]);
  assert.deepEqual(mapper.getIntentBindings().sprint, ["ShiftLeft", "ShiftRight"]); // Preserved
  assert.deepEqual(mapper.getIntentBindings().hide, ["KeyC"]); // Preserved
});

test("InputMapper resetToDefaults restores all bindings", () => {
  const mapper = new InputMapper();
  mapper.setBinding("interact", ["KeyF"]);
  mapper.setBinding("sprint", ["Space"]);
  mapper.setMovementBinding("left", ["KeyQ"]);

  mapper.resetToDefaults();

  assert.deepEqual(mapper.getIntentBindings(), DEFAULT_INTENT_BINDINGS_CONFIG);
  assert.deepEqual(mapper.getMovementBindings(), {
    left: [...DEFAULT_MOVEMENT_BINDINGS.left],
    right: [...DEFAULT_MOVEMENT_BINDINGS.right],
    forward: [...DEFAULT_MOVEMENT_BINDINGS.forward],
    backward: [...DEFAULT_MOVEMENT_BINDINGS.backward],
  });
});

test("InputMapper setBinding replaces all keys for an intent", () => {
  const mapper = new InputMapper();
  mapper.setBinding("interact", ["KeyF", "KeyG"]);

  assert.deepEqual(mapper.getIntentBindings().interact, ["KeyF", "KeyG"]);
});

test("InputMapper setBinding accepts invalid key codes (ignores them)", () => {
  const mapper = new InputMapper();
  const result = mapper.setBinding("interact", ["InvalidKey", "KeyF"]);

  assert.equal(result.success, true);
  // Invalid keys are ignored, valid keys are used
  assert.deepEqual(mapper.getIntentBindings().interact, ["KeyF"]);
});

test("InputMapper setBinding rejects conflicting keys with other intents", () => {
  const mapper = new InputMapper();
  // Sprint is bound to ShiftLeft by default
  const result = mapper.setBinding("interact", ["ShiftLeft"]);

  assert.equal(result.success, false);
  assert.ok(result.error?.includes("ShiftLeft"));
  assert.equal(result.conflictingAction, "sprint");
  assert.equal(result.conflictingKey, "ShiftLeft");
});

test("InputMapper setBinding rejects conflicting keys with movement", () => {
  const mapper = new InputMapper();
  // Movement left is bound to KeyA by default
  const result = mapper.setBinding("interact", ["KeyA"]);

  assert.equal(result.success, false);
  assert.ok(result.error?.includes('movement "left"'));
});

test("InputMapper addBinding adds a key to existing binding", () => {
  const mapper = new InputMapper();
  // Interact defaults to KeyE
  const result = mapper.addBinding("interact", "KeyF");

  assert.equal(result.success, true);
  assert.deepEqual(mapper.getIntentBindings().interact, ["KeyE", "KeyF"]);
});

test("InputMapper addBinding rejects duplicate key for same intent", () => {
  const mapper = new InputMapper();
  const result = mapper.addBinding("interact", "KeyE");

  assert.equal(result.success, true); // No-op, already bound
  assert.deepEqual(mapper.getIntentBindings().interact, ["KeyE"]);
});

test("InputMapper addBinding rejects conflicting key with other intent", () => {
  const mapper = new InputMapper();
  const result = mapper.addBinding("interact", "ShiftLeft"); // Used by sprint

  assert.equal(result.success, false);
  assert.equal(result.conflictingAction, "sprint");
});

test("InputMapper addBinding rejects conflicting key with movement", () => {
  const mapper = new InputMapper();
  const result = mapper.addBinding("interact", "KeyA"); // Used by move-left

  assert.equal(result.success, false);
  assert.ok(result.error?.includes('movement "left"'));
});

test("InputMapper removeBinding removes a key from intent", () => {
  const mapper = new InputMapper();
  mapper.addBinding("interact", "KeyF");
  const result = mapper.removeBinding("interact", "KeyF");

  assert.equal(result.success, true);
  assert.deepEqual(mapper.getIntentBindings().interact, ["KeyE"]);
});

test("InputMapper removeBinding rejects removing non-bound key", () => {
  const mapper = new InputMapper();
  const result = mapper.removeBinding("interact", "KeyF");

  assert.equal(result.success, false);
  assert.ok(result.error?.includes("not bound"));
});

test("InputMapper removeBinding prevents removing last binding", () => {
  const mapper = new InputMapper();
  // interact only has KeyE by default
  const result = mapper.removeBinding("interact", "KeyE");

  assert.equal(result.success, false);
  assert.ok(result.error?.includes("last binding"));
});

test("InputMapper setMovementBinding sets movement keys", () => {
  const mapper = new InputMapper();
  const result = mapper.setMovementBinding("left", ["KeyQ", "KeyZ"]);

  assert.equal(result.success, true);
  assert.deepEqual(mapper.getMovementBindings().left, ["KeyQ", "KeyZ"]);
});

test("InputMapper setMovementBinding rejects conflict with intent", () => {
  const mapper = new InputMapper();
  const result = mapper.setMovementBinding("left", ["KeyE"]); // Used by interact

  assert.equal(result.success, false);
  assert.equal(result.conflictingAction, "interact");
});

test("InputMapper setMovementBinding rejects conflict with other movement axis", () => {
  const mapper = new InputMapper();
  // forward is KeyW by default
  const result = mapper.setMovementBinding("left", ["KeyW"]);

  assert.equal(result.success, false);
  assert.ok(result.error?.includes('movement "forward"'));
});

test("InputMapper getAllBoundKeys returns all bindings", () => {
  const mapper = new InputMapper();
  const allKeys = mapper.getAllBoundKeys();

  assert.ok(allKeys.interact);
  assert.ok(allKeys.sprint);
  assert.ok(allKeys.hide);
  assert.ok(allKeys.cancel);
  assert.ok(allKeys["move-left"]);
  assert.ok(allKeys["move-right"]);
  assert.ok(allKeys["move-forward"]);
  assert.ok(allKeys["move-backward"]);
});

test("InputMapper isKeyBound detects bound keys", () => {
  const mapper = new InputMapper();

  assert.deepEqual(mapper.isKeyBound("KeyE"), { bound: true, action: "interact" });
  assert.deepEqual(mapper.isKeyBound("ShiftLeft"), { bound: true, action: "sprint" });
  assert.deepEqual(mapper.isKeyBound("KeyA"), { bound: true, action: "move-left" });
  assert.deepEqual(mapper.isKeyBound("KeyZ"), { bound: false });
});

test("InputMapper toPlayerInputOptions creates correct options", () => {
  const mapper = new InputMapper();
  mapper.setBinding("interact", ["KeyF"]);
  mapper.addBinding("sprint", "Space");

  const options = mapper.toPlayerInputOptions();

  assert.deepEqual(options.bindings?.interact, ["KeyF"]);
  assert.deepEqual(options.bindings?.sprint, ["ShiftLeft", "ShiftRight", "Space"]);
});

test("InputMapper fromConfig ignores invalid key codes", () => {
  const mapper = new InputMapper();
  mapper.fromConfig({
    intents: {
      interact: ["KeyF", "InvalidKey"],
      sprint: ["ShiftLeft"],
    },
  });

  // Should only keep valid codes
  assert.deepEqual(mapper.getIntentBindings().interact, ["KeyF"]);
  assert.deepEqual(mapper.getIntentBindings().sprint, ["ShiftLeft"]);
});

test("InputMapper fromConfig ignores empty arrays", () => {
  const mapper = new InputMapper();
  mapper.fromConfig({
    intents: {
      interact: [], // Empty - should not replace
    },
  });

  // Should preserve default
  assert.deepEqual(mapper.getIntentBindings().interact, ["KeyE"]);
});

test("InputMapper constructor accepts partial config", () => {
  const mapper = new InputMapper({
    intents: { interact: ["KeyF"] },
    movement: { left: ["KeyQ"] },
  });

  assert.deepEqual(mapper.getIntentBindings().interact, ["KeyF"]);
  assert.deepEqual(mapper.getIntentBindings().sprint, ["ShiftLeft", "ShiftRight"]); // Default preserved
  assert.deepEqual(mapper.getMovementBindings().left, ["KeyQ"]);
  assert.deepEqual(mapper.getMovementBindings().right, ["KeyD", "ArrowRight"]); // Default preserved
});

test("VALID_KEY_CODES contains expected keys", () => {
  assert.ok(VALID_KEY_CODES.has("KeyE"));
  assert.ok(VALID_KEY_CODES.has("ShiftLeft"));
  assert.ok(VALID_KEY_CODES.has("ArrowLeft"));
  assert.ok(VALID_KEY_CODES.has("Space"));
  assert.ok(VALID_KEY_CODES.has("Escape"));
  assert.ok(!VALID_KEY_CODES.has("InvalidKey"));
});

test("DEFAULT_INTENT_BINDINGS_CONFIG matches expected defaults", () => {
  assert.deepEqual(DEFAULT_INTENT_BINDINGS_CONFIG.interact, ["KeyE"]);
  assert.deepEqual(DEFAULT_INTENT_BINDINGS_CONFIG.sprint, ["ShiftLeft", "ShiftRight"]);
  assert.deepEqual(DEFAULT_INTENT_BINDINGS_CONFIG.hide, ["KeyC"]);
  assert.deepEqual(DEFAULT_INTENT_BINDINGS_CONFIG.cancel, ["Escape"]);
});

test("DEFAULT_MOVEMENT_BINDINGS matches expected defaults", () => {
  assert.deepEqual(DEFAULT_MOVEMENT_BINDINGS.left, ["KeyA", "ArrowLeft"]);
  assert.deepEqual(DEFAULT_MOVEMENT_BINDINGS.right, ["KeyD", "ArrowRight"]);
  assert.deepEqual(DEFAULT_MOVEMENT_BINDINGS.forward, ["KeyW", "ArrowUp"]);
  assert.deepEqual(DEFAULT_MOVEMENT_BINDINGS.backward, ["KeyS", "ArrowDown"]);
});