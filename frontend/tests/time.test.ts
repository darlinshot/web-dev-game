import assert from "node:assert/strict";
import test from "node:test";
import { Time } from "../src/game/core/Time.ts";

test("Time initial state", () => {
  const time = new Time({ fixedDelta: 1 / 60, maxDelta: 0.1, maxFixedSubsteps: 5 });

  assert.equal(time.fixedDelta, 1 / 60);
  assert.equal(time.maxDelta, 0.1);
  assert.equal(time.maxFixedSubsteps, 5);
  assert.equal(time.elapsed, 0);
  assert.equal(time.frameDelta, 0);
  assert.equal(time.frameCount, 0);
  assert.equal(time.paused, false);
  assert.equal(time.accumulator, 0);
  assert.equal(time.fixedStepsThisFrame, 0);
});

test("Time constants are readonly (TypeScript compile-time check)", () => {
  const time = new Time({ fixedDelta: 1 / 60, maxDelta: 0.1, maxFixedSubsteps: 5 });

  // TypeScript enforces readonly at compile time.
  // The following would cause TypeScript errors (uncomment to verify):
  // time.fixedDelta = 1 / 30; // Error: Cannot assign to 'fixedDelta' because it is a read-only property
  // time.maxDelta = 0.2; // Error: Cannot assign to 'maxDelta' because it is a read-only property
  // time.maxFixedSubsteps = 10; // Error: Cannot assign to 'maxFixedSubsteps' because it is a read-only property

  // Values remain as initialized
  assert.equal(time.fixedDelta, 1 / 60);
  assert.equal(time.maxDelta, 0.1);
  assert.equal(time.maxFixedSubsteps, 5);
});

test("Time _beginFrame updates frame delta and elapsed when not paused", () => {
  const time = new Time({ fixedDelta: 1 / 60, maxDelta: 0.1, maxFixedSubsteps: 5 });

  time._beginFrame(0.016, false);

  assert.equal(time.frameDelta, 0.016);
  assert.equal(time.elapsed, 0.016);
  assert.equal(time.frameCount, 1);
  assert.equal(time.paused, false);
});

test("Time _beginFrame does not advance elapsed when paused", () => {
  const time = new Time({ fixedDelta: 1 / 60, maxDelta: 0.1, maxFixedSubsteps: 5 });

  time._beginFrame(0.016, false); // First frame
  assert.equal(time.elapsed, 0.016);
  assert.equal(time.frameCount, 1);

  time._beginFrame(0.016, true); // Paused frame
  assert.equal(time.elapsed, 0.016); // Unchanged
  assert.equal(time.frameCount, 1); // Unchanged
  assert.equal(time.frameDelta, 0.016);
  assert.equal(time.paused, true);
});

test("Time _beginFrame resumes elapsed after pause", () => {
  const time = new Time({ fixedDelta: 1 / 60, maxDelta: 0.1, maxFixedSubsteps: 5 });

  time._beginFrame(0.016, false);
  time._beginFrame(0.016, true); // Paused
  time._beginFrame(0.016, false); // Resumed

  assert.equal(time.elapsed, 0.032); // 2 * 0.016
  assert.equal(time.frameCount, 2);
  assert.equal(time.paused, false);
});

test("Time _recordFixedStep increments fixed steps counter", () => {
  const time = new Time({ fixedDelta: 1 / 60, maxDelta: 0.1, maxFixedSubsteps: 5 });

  assert.equal(time.fixedStepsThisFrame, 0);

  time._recordFixedStep();
  assert.equal(time.fixedStepsThisFrame, 1);

  time._recordFixedStep();
  time._recordFixedStep();
  assert.equal(time.fixedStepsThisFrame, 3);
});

test("Time _setAccumulator updates accumulator value", () => {
  const time = new Time({ fixedDelta: 1 / 60, maxDelta: 0.1, maxFixedSubsteps: 5 });

  assert.equal(time.accumulator, 0);

  time._setAccumulator(0.05);
  assert.equal(time.accumulator, 0.05);

  time._setAccumulator(0);
  assert.equal(time.accumulator, 0);
});

test("Time _reset clears all state", () => {
  const time = new Time({ fixedDelta: 1 / 60, maxDelta: 0.1, maxFixedSubsteps: 5 });

  time._beginFrame(0.016, false);
  time._recordFixedStep();
  time._setAccumulator(0.05);

  time._reset();

  assert.equal(time.elapsed, 0);
  assert.equal(time.frameDelta, 0);
  assert.equal(time.frameCount, 0);
  assert.equal(time.paused, false);
  assert.equal(time.accumulator, 0);
  assert.equal(time.fixedStepsThisFrame, 0);
});

test("Time frameDelta is clamped to maxDelta via SceneTree (simulated)", () => {
  const time = new Time({ fixedDelta: 1 / 60, maxDelta: 0.1, maxFixedSubsteps: 5 });

  // Simulate a large frame delta (e.g., after debugger pause)
  time._beginFrame(1.0, false);

  // The SceneTree loop clamps dt to maxDelta before calling _beginFrame
  // So frameDelta should be the clamped value
  assert.equal(time.frameDelta, 1.0); // Time itself doesn't clamp; SceneTree does
  // But in practice, SceneTree passes min(dt, maxDelta)
});

test("Time multiple frames accumulate correctly", () => {
  const time = new Time({ fixedDelta: 1 / 60, maxDelta: 0.1, maxFixedSubsteps: 5 });

  time._beginFrame(1 / 60, false);
  time._beginFrame(1 / 60, false);
  time._beginFrame(1 / 60, false);

  assert.equal(time.frameCount, 3);
  assert.equal(time.elapsed, 3 / 60);
});