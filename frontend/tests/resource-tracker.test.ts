import assert from "node:assert/strict";
import test from "node:test";
import { ResourceTracker, ResourceTrackerHelpers } from "../src/game/core/ResourceTracker.ts";
import * as THREE from "three";

test("ResourceTracker initial state", () => {
  const tracker = new ResourceTracker();

  assert.equal(tracker.enabled, false);
  assert.deepEqual(tracker.getResources(), []);
  assert.deepEqual(tracker.getActiveResources(), []);
});

test("ResourceTracker disabled by default - no tracking occurs", () => {
  const tracker = new ResourceTracker();
  const geometry = new THREE.BoxGeometry(1, 1, 1);

  tracker.track(geometry, "geometry", "test");

  assert.deepEqual(tracker.getResources(), []);
  assert.deepEqual(tracker.getActiveResources(), []);
});

test("ResourceTracker tracks geometry when enabled", () => {
  const tracker = new ResourceTracker({ captureStacks: false });
  tracker.setEnabled(true);

  const geometry = new THREE.BoxGeometry(1, 1, 1);
  geometry.name = "TestBox";

  ResourceTrackerHelpers.trackGeometry(tracker, geometry, "MyBox");

  const resources = tracker.getResources();
  assert.equal(resources.length, 1);
  assert.equal(resources[0].type, "geometry");
  assert.equal(resources[0].name, "MyBox");
  assert.equal(resources[0].uuid, geometry.uuid);
  assert.equal(resources[0].disposedAt, undefined);
});

test("ResourceTracker tracks material when enabled", () => {
  const tracker = new ResourceTracker();
  tracker.setEnabled(true);

  const material = new THREE.MeshStandardMaterial({ color: 0xff0000 });
  material.name = "RedMaterial";

  ResourceTrackerHelpers.trackMaterial(tracker, material);

  const resources = tracker.getResources();
  assert.equal(resources.length, 1);
  assert.equal(resources[0].type, "material");
  assert.equal(resources[0].name, "RedMaterial");
});

test("ResourceTracker tracks texture when enabled", () => {
  const tracker = new ResourceTracker();
  tracker.setEnabled(true);

  const texture = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1);
  texture.name = "TestTexture";

  ResourceTrackerHelpers.trackTexture(tracker, texture);

  const resources = tracker.getResources();
  assert.equal(resources.length, 1);
  assert.equal(resources[0].type, "texture");
  assert.equal(resources[0].name, "TestTexture");
});

test("ResourceTracker untrack marks as disposed", () => {
  const tracker = new ResourceTracker();
  tracker.setEnabled(true);

  const geometry = new THREE.BoxGeometry(1, 1, 1);
  ResourceTrackerHelpers.trackGeometry(tracker, geometry);

  assert.equal(tracker.getActiveResources().length, 1);

  ResourceTrackerHelpers.untrackGeometry(tracker, geometry);

  assert.equal(tracker.getActiveResources().length, 0);
  const all = tracker.getResources();
  assert.equal(all.length, 1);
  assert.ok(all[0].disposedAt);
});

test("ResourceTracker getActiveCounts returns correct counts", () => {
  const tracker = new ResourceTracker();
  tracker.setEnabled(true);

  const geo1 = new THREE.BoxGeometry(1, 1, 1);
  const geo2 = new THREE.SphereGeometry(1);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const tex = new THREE.DataTexture(new Uint8Array(4), 1, 1);

  ResourceTrackerHelpers.trackGeometry(tracker, geo1);
  ResourceTrackerHelpers.trackGeometry(tracker, geo2);
  ResourceTrackerHelpers.trackMaterial(tracker, mat);
  ResourceTrackerHelpers.trackTexture(tracker, tex);

  const counts = tracker.getActiveCounts();
  assert.equal(counts.geometry, 2);
  assert.equal(counts.material, 1);
  assert.equal(counts.texture, 1);
  assert.equal(counts.renderTarget, 0);
  assert.equal(counts.other, 0);
});

test("ResourceTracker getPotentialLeaks finds old undisposed resources", () => {
  const tracker = new ResourceTracker();
  tracker.setEnabled(true);

  const geometry = new THREE.BoxGeometry(1, 1, 1);
  ResourceTrackerHelpers.trackGeometry(tracker, geometry);

  // Manually set allocation time to past
  const resources = tracker.getResources();
  resources[0].allocatedAt = new Date(Date.now() - 120000).toISOString(); // 2 minutes ago

  const leaks = tracker.getPotentialLeaks(60000); // 60 second threshold
  assert.equal(leaks.length, 1);
  assert.equal(leaks[0].uuid, geometry.uuid);
});

test("ResourceTracker getPotentialLeaks ignores disposed resources", () => {
  const tracker = new ResourceTracker();
  tracker.setEnabled(true);

  const geometry = new THREE.BoxGeometry(1, 1, 1);
  ResourceTrackerHelpers.trackGeometry(tracker, geometry);
  ResourceTrackerHelpers.untrackGeometry(tracker, geometry);

  // Even if allocation was long ago, disposed resources aren't leaks
  const resources = tracker.getResources();
  resources[0].allocatedAt = new Date(Date.now() - 120000).toISOString();

  const leaks = tracker.getPotentialLeaks(60000);
  assert.equal(leaks.length, 0);
});

test("ResourceTracker clear removes all records", () => {
  const tracker = new ResourceTracker();
  tracker.setEnabled(true);

  const geometry = new THREE.BoxGeometry(1, 1, 1);
  ResourceTrackerHelpers.trackGeometry(tracker, geometry);

  tracker.clear();

  assert.deepEqual(tracker.getResources(), []);
  assert.deepEqual(tracker.getActiveResources(), []);
});

test("ResourceTracker respects maxEntries limit", () => {
  const tracker = new ResourceTracker({ maxEntries: 5 });
  tracker.setEnabled(true);

  for (let i = 0; i < 10; i++) {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    geometry.name = `Box${i}`;
    ResourceTrackerHelpers.trackGeometry(tracker, geometry);
  }

  // Should only keep the last 5
  assert.equal(tracker.getResources().length, 5);
  // The oldest (Box0-Box4) should be evicted
  const names = tracker.getResources().map((r) => r.name);
  assert.ok(names.every((n) => n.startsWith("Box")));
  // Box5-Box9 should remain
  assert.ok(names.some((n) => n === "Box9"));
});

test("ResourceTracker report generates summary string", () => {
  const tracker = new ResourceTracker();
  tracker.setEnabled(true);

  const geometry = new THREE.BoxGeometry(1, 1, 1);
  ResourceTrackerHelpers.trackGeometry(tracker, geometry);

  const report = tracker.report();
  assert.ok(report.includes("ResourceTracker Report"));
  assert.ok(report.includes("Tracked total: 1"));
  assert.ok(report.includes("Active: 1"));
  assert.ok(report.includes("geo: 1"));
});

test("ResourceTracker setEnabled toggles tracking", () => {
  const tracker = new ResourceTracker();
  const geometry = new THREE.BoxGeometry(1, 1, 1);

  // Disabled
  tracker.track(geometry, "geometry");
  assert.equal(tracker.getResources().length, 0);

  // Enable
  tracker.setEnabled(true);
  tracker.track(geometry, "geometry");
  assert.equal(tracker.getResources().length, 1);

  // Disable again
  tracker.setEnabled(false);
  const geometry2 = new THREE.BoxGeometry(1, 1, 1);
  tracker.track(geometry2, "geometry");
  assert.equal(tracker.getResources().length, 1); // Still 1, no new tracking
});

test("ResourceTracker captureStacks includes stack trace", () => {
  const tracker = new ResourceTracker({ captureStacks: true });
  tracker.setEnabled(true);

  const geometry = new THREE.BoxGeometry(1, 1, 1);
  ResourceTrackerHelpers.trackGeometry(tracker, geometry);

  const resources = tracker.getResources();
  assert.ok(resources[0].stack);
  assert.ok(resources[0].stack!.includes("ResourceTracker"));
});

test("ResourceTracker handles objects without uuid gracefully", () => {
  const tracker = new ResourceTracker();
  tracker.setEnabled(true);

  const plainObject = { custom: "object" };
  tracker.track(plainObject as any, "other", "PlainObject");

  const resources = tracker.getResources();
  assert.equal(resources.length, 1);
  assert.equal(resources[0].type, "other");
  assert.ok(resources[0].uuid); // Should have generated a UUID
});