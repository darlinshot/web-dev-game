import assert from "node:assert/strict";
import test from "node:test";
import { InputBuffer, DEFAULT_ACTION_BUFFER_CONFIG } from "../src/game/input/InputBuffer.ts";
import type { InputIntent } from "../src/game/input/PlayerInput.ts";

test("InputBuffer initial state", () => {
  const buffer = new InputBuffer();

  assert.equal(buffer.size, 0);
  assert.equal(buffer.has("interact"), false);
  assert.equal(buffer.getRemainingTime("interact"), 0);
});

test("InputBuffer push and has", () => {
  const buffer = new InputBuffer();

  buffer.push("interact", 1.0);

  assert.equal(buffer.size, 1);
  assert.equal(buffer.has("interact"), true);
  assert.equal(buffer.has("hide"), false);
});

test("InputBuffer consume removes action", () => {
  const buffer = new InputBuffer();

  buffer.push("interact", 1.0);
  assert.equal(buffer.has("interact"), true);

  const consumed = buffer.consume("interact");
  assert.equal(consumed, true);
  assert.equal(buffer.has("interact"), false);
  assert.equal(buffer.size, 0);
});

test("InputBuffer consume non-existent returns false", () => {
  const buffer = new InputBuffer();

  const consumed = buffer.consume("interact");
  assert.equal(consumed, false);
});

test("InputBuffer expire after TTL", () => {
  const buffer = new InputBuffer();

  buffer.push("interact", 1.0);
  assert.equal(buffer.has("interact"), true);

  // Advance time past TTL (default 0.5s for interact)
  buffer.update(1.6); // 1.0 + 0.5 + 0.1 = 1.6 > TTL

  assert.equal(buffer.has("interact"), false);
  assert.equal(buffer.size, 0);
});

test("InputBuffer getRemainingTime", () => {
  const buffer = new InputBuffer();

  // Before update, currentTime is 0. Pushed at 1.0, so remaining = 0.5 - (0 - 1.0) = 1.5
  // But we cap at TTL (0.5), so it should return 0.5
  buffer.push("interact", 1.0);
  assert.equal(buffer.getRemainingTime("interact"), 0.5);

  buffer.update(1.2);
  const remaining = buffer.getRemainingTime("interact");
  assert.ok(remaining > 0 && remaining <= 0.5);
});

test("InputBuffer push duplicate with allowMultiple=false refreshes timestamp", () => {
  const buffer = new InputBuffer();

  buffer.push("interact", 1.0);
  buffer.push("interact", 1.1); // Second push, should refresh

  assert.equal(buffer.size, 1);

  // At time 1.6 (0.5s after 1.1), should still be valid
  buffer.update(1.6);
  assert.equal(buffer.has("interact"), true);
});

test("InputBuffer allowMultiple=true queues multiple presses", () => {
  const config = {
    interact: { ttl: 0.5, allowMultiple: true },
    hide: { ttl: 0.5, allowMultiple: false },
    cancel: { ttl: 0.5, allowMultiple: false },
    sprint: { ttl: 0, allowMultiple: false },
  };
  const buffer = new InputBuffer(config);

  buffer.push("interact", 1.0);
  buffer.push("interact", 1.1);

  assert.equal(buffer.size, 2);

  // Consume one
  buffer.consume("interact");
  assert.equal(buffer.size, 1);
});

test("InputBuffer sprint not buffered (ttl=0)", () => {
  const buffer = new InputBuffer();

  buffer.push("sprint", 1.0);

  assert.equal(buffer.has("sprint"), false);
  assert.equal(buffer.size, 0);
});

test("InputBuffer clear specific action", () => {
  const buffer = new InputBuffer();

  buffer.push("interact", 1.0);
  buffer.push("hide", 1.0);

  assert.equal(buffer.size, 2);

  buffer.clear("interact");

  assert.equal(buffer.size, 1);
  assert.equal(buffer.has("interact"), false);
  assert.equal(buffer.has("hide"), true);
});

test("InputBuffer clearAll", () => {
  const buffer = new InputBuffer();

  buffer.push("interact", 1.0);
  buffer.push("hide", 1.0);
  buffer.push("cancel", 1.0);

  assert.equal(buffer.size, 3);

  buffer.clearAll();

  assert.equal(buffer.size, 0);
  assert.equal(buffer.has("interact"), false);
  assert.equal(buffer.has("hide"), false);
  assert.equal(buffer.has("cancel"), false);
});

test("InputBuffer update removes consumed actions", () => {
  const buffer = new InputBuffer();

  buffer.push("interact", 1.0);
  assert.equal(buffer.has("interact"), true);

  buffer.consume("interact");

  // Consumed action no longer returned by has(), but still in buffer until update
  assert.equal(buffer.has("interact"), false);
  // Size filters consumed, so it's 0
  assert.equal(buffer.size, 0);
  // But the internal buffer still has the entry until update cleans it
  assert.equal(buffer.getActions().length, 1);

  buffer.update(1.1);

  // After update, consumed action is fully removed
  assert.equal(buffer.getActions().length, 0);
});

test("InputBuffer multiple action types independent", () => {
  const buffer = new InputBuffer();

  buffer.push("interact", 1.0);
  buffer.push("hide", 1.1);
  buffer.push("cancel", 1.2);

  assert.equal(buffer.size, 3);
  assert.equal(buffer.has("interact"), true);
  assert.equal(buffer.has("hide"), true);
  assert.equal(buffer.has("cancel"), true);

  buffer.consume("interact");
  assert.equal(buffer.size, 2);
  assert.equal(buffer.has("interact"), false);
  assert.equal(buffer.has("hide"), true);
  assert.equal(buffer.has("cancel"), true);
});

test("InputBuffer custom config per action", () => {
  const config = {
    interact: { ttl: 1.0, allowMultiple: false },
    hide: { ttl: 0.2, allowMultiple: false },
    cancel: { ttl: 0.5, allowMultiple: true },
    sprint: { ttl: 0, allowMultiple: false },
  };
  const buffer = new InputBuffer(config);

  // interact has 1s TTL
  buffer.push("interact", 1.0);
  buffer.update(1.8); // 0.8s elapsed, still within 1s TTL
  assert.equal(buffer.has("interact"), true);

  buffer.update(2.1); // 1.1s elapsed, past 1s TTL
  assert.equal(buffer.has("interact"), false);

  // cancel allows multiple
  buffer.push("cancel", 1.0);
  buffer.push("cancel", 1.1);
  assert.equal(buffer.size, 2);
});

test("InputBuffer getActions returns readonly view", () => {
  const buffer = new InputBuffer();

  buffer.push("interact", 1.0);
  buffer.push("hide", 1.0);

  const actions = buffer.getActions();
  assert.equal(actions.length, 2);
  assert.ok(actions.some((a) => a.intent === "interact"));
  assert.ok(actions.some((a) => a.intent === "hide"));
});

test("InputBuffer createInputBufferIntegration helper", () => {
  const buffer = new InputBuffer();

  // Mock PlayerInput
  const mockPlayerInput = {
    wasPressed: (intent: string) => intent === "interact",
  };

  const integration = (() => {
    // Replicate the helper logic
    const intents = ["interact", "hide", "cancel"] as const;
    return {
      checkAndPush(time: number): void {
        for (const intent of intents) {
          if (mockPlayerInput.wasPressed(intent)) {
            buffer.push(intent, time);
          }
        }
      },
    };
  })();

  integration.checkAndPush(1.0);

  assert.equal(buffer.size, 1);
  assert.equal(buffer.has("interact"), true);
  assert.equal(buffer.has("hide"), false);
});

test("DEFAULT_ACTION_BUFFER_CONFIG has correct defaults", () => {
  assert.equal(DEFAULT_ACTION_BUFFER_CONFIG.interact.ttl, 0.5);
  assert.equal(DEFAULT_ACTION_BUFFER_CONFIG.interact.allowMultiple, false);
  assert.equal(DEFAULT_ACTION_BUFFER_CONFIG.hide.ttl, 0.5);
  assert.equal(DEFAULT_ACTION_BUFFER_CONFIG.hide.allowMultiple, false);
  assert.equal(DEFAULT_ACTION_BUFFER_CONFIG.cancel.ttl, 0.5);
  assert.equal(DEFAULT_ACTION_BUFFER_CONFIG.cancel.allowMultiple, false);
  assert.equal(DEFAULT_ACTION_BUFFER_CONFIG.sprint.ttl, 0);
  assert.equal(DEFAULT_ACTION_BUFFER_CONFIG.sprint.allowMultiple, false);
});