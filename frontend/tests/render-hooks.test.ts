import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { RenderHooks } from "../src/game/core/RenderHooks.ts";

// Mock Three.js objects for testing
const mockRenderer = {} as THREE.WebGLRenderer;
const mockScene = {} as THREE.Scene;
const mockCamera = {} as THREE.Camera;

test("RenderHooks initial state", () => {
  const hooks = new RenderHooks();

  assert.equal(hooks.preRenderCount, 0);
  assert.equal(hooks.postRenderCount, 0);
});

test("onPreRender registers and returns removal function", () => {
  const hooks = new RenderHooks();
  let called = false;

  const remove = hooks.onPreRender(() => {
    called = true;
  });

  assert.equal(hooks.preRenderCount, 1);
  assert.equal(hooks.postRenderCount, 0);

  hooks._firePreRender(mockRenderer, mockScene, mockCamera);
  assert.equal(called, true);

  // Removal function works
  called = false;
  remove();
  hooks._firePreRender(mockRenderer, mockScene, mockCamera);
  assert.equal(called, false);
  assert.equal(hooks.preRenderCount, 0);
});

test("onPostRender registers and returns removal function", () => {
  const hooks = new RenderHooks();
  let called = false;

  const remove = hooks.onPostRender(() => {
    called = true;
  });

  assert.equal(hooks.preRenderCount, 0);
  assert.equal(hooks.postRenderCount, 1);

  hooks._firePostRender(mockRenderer, mockScene, mockCamera);
  assert.equal(called, true);

  // Removal function works
  called = false;
  remove();
  hooks._firePostRender(mockRenderer, mockScene, mockCamera);
  assert.equal(called, false);
  assert.equal(hooks.postRenderCount, 0);
});

test("Multiple pre-render hooks execute in registration order", () => {
  const hooks = new RenderHooks();
  const order: number[] = [];

  hooks.onPreRender(() => order.push(1));
  hooks.onPreRender(() => order.push(2));
  hooks.onPreRender(() => order.push(3));

  hooks._firePreRender(mockRenderer, mockScene, mockCamera);

  assert.deepEqual(order, [1, 2, 3]);
});

test("Multiple post-render hooks execute in registration order", () => {
  const hooks = new RenderHooks();
  const order: number[] = [];

  hooks.onPostRender(() => order.push(1));
  hooks.onPostRender(() => order.push(2));
  hooks.onPostRender(() => order.push(3));

  hooks._firePostRender(mockRenderer, mockScene, mockCamera);

  assert.deepEqual(order, [1, 2, 3]);
});

test("remove() removes callback from both pre and post", () => {
  const hooks = new RenderHooks();
  let preCalled = false;
  let postCalled = false;

  const callback = () => {
    preCalled = true;
    postCalled = true;
  };

  hooks.onPreRender(callback);
  hooks.onPostRender(callback);

  assert.equal(hooks.preRenderCount, 1);
  assert.equal(hooks.postRenderCount, 1);

  const removed = hooks.remove(callback);

  assert.equal(removed, true);
  assert.equal(hooks.preRenderCount, 0);
  assert.equal(hooks.postRenderCount, 0);

  hooks._firePreRender(mockRenderer, mockScene, mockCamera);
  hooks._firePostRender(mockRenderer, mockScene, mockCamera);

  assert.equal(preCalled, false);
  assert.equal(postCalled, false);
});

test("remove() returns false for unknown callback", () => {
  const hooks = new RenderHooks();

  const removed = hooks.remove(() => {});

  assert.equal(removed, false);
});

test("Removal during dispatch affects next frame (safe)", () => {
  const hooks = new RenderHooks();
  const order: number[] = [];

  // Register first hook that will be removed
  const removeFirst = hooks.onPreRender(() => {
    order.push(1);
  });

  // Register second hook that removes the first during dispatch
  hooks.onPreRender(() => {
    order.push(2);
    removeFirst(); // Remove during dispatch - affects NEXT frame
  });

  // Register third hook
  hooks.onPreRender(() => {
    order.push(3);
  });

  // First frame: all three execute in registration order (1, 2, 3)
  hooks._firePreRender(mockRenderer, mockScene, mockCamera);
  assert.deepEqual(order, [1, 2, 3]);

  // Second frame: first hook removed, only 2 and 3 execute
  order.length = 0;
  hooks._firePreRender(mockRenderer, mockScene, mockCamera);
  assert.deepEqual(order, [2, 3]);
  assert.equal(hooks.preRenderCount, 2); // First removed, second and third remain
});

test("clear() removes all hooks", () => {
  const hooks = new RenderHooks();

  hooks.onPreRender(() => {});
  hooks.onPreRender(() => {});
  hooks.onPostRender(() => {});

  assert.equal(hooks.preRenderCount, 2);
  assert.equal(hooks.postRenderCount, 1);

  hooks.clear();

  assert.equal(hooks.preRenderCount, 0);
  assert.equal(hooks.postRenderCount, 0);
});

test("Error in one hook does not stop others", () => {
  const hooks = new RenderHooks();
  const order: number[] = [];

  hooks.onPreRender(() => {
    order.push(1);
    throw new Error("Hook 1 error");
  });

  hooks.onPreRender(() => {
    order.push(2);
  });

  hooks.onPreRender(() => {
    order.push(3);
  });

  // Should not throw, errors are caught and logged
  hooks._firePreRender(mockRenderer, mockScene, mockCamera);

  // All hooks should have executed (error isolated)
  assert.deepEqual(order, [1, 2, 3]);
});

test("Hooks not called after disposal simulation (clear)", () => {
  const hooks = new RenderHooks();
  let called = false;

  hooks.onPreRender(() => {
    called = true;
  });

  hooks.clear();
  hooks._firePreRender(mockRenderer, mockScene, mockCamera);

  assert.equal(called, false);
});

test("Pre and post render are independent", () => {
  const hooks = new RenderHooks();
  let preCount = 0;
  let postCount = 0;

  hooks.onPreRender(() => preCount++);
  hooks.onPreRender(() => preCount++);
  hooks.onPostRender(() => postCount++);

  hooks._firePreRender(mockRenderer, mockScene, mockCamera);
  hooks._firePostRender(mockRenderer, mockScene, mockCamera);

  assert.equal(preCount, 2);
  assert.equal(postCount, 1);
});