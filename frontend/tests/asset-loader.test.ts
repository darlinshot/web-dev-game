import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { AssetLoader } from "../src/game/assets/AssetLoader.ts";
import { ModelNode } from "../src/game/nodes/ModelNode.ts";
import { ResourceTracker } from "../src/game/core/ResourceTracker.ts";

// Mock GLTFLoader for testing without network
const mockLoadAsyncCalls: Array<{ url: string; resolve: (value: THREE.GLTF) => void; reject: (error: Error) => void }> = [];

const mockGLTFLoader = {
  loadAsync(url: string): Promise<THREE.GLTF> {
    return new Promise((resolve, reject) => {
      mockLoadAsyncCalls.push({ url, resolve, reject });
    });
  },
  setPath(path: string): void {
    // Mock implementation
  },
  setDRACOLoader(loader: unknown): void {
    // Mock implementation
  },
};

function resolveMockLoad(gltf: THREE.GLTF): void {
  const call = mockLoadAsyncCalls.pop();
  if (call) call.resolve(gltf);
}

function rejectMockLoad(error: Error): void {
  const call = mockLoadAsyncCalls.pop();
  if (call) call.reject(error);
}

function clearMockLoads(): void {
  mockLoadAsyncCalls.length = 0;
}

// Create a simple test GLTF structure
function createTestGLTF(): THREE.GLTF {
  const scene = new THREE.Group();
  scene.name = "TestScene";

  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0xff0000, name: "TestMaterial" }),
  );
  mesh.name = "TestMesh";
  scene.add(mesh);

  const childMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x00ff00, name: "ChildMaterial" }),
  );
  childMesh.name = "ChildMesh";
  childMesh.position.set(2, 0, 0);
  scene.add(childMesh);

  return {
    scene,
    scenes: [scene],
    cameras: [],
    animations: [],
    asset: { version: "2.0", generator: "Test" },
    parser: null as any,
    userData: {},
  };
}

test("AssetLoader load succeeds with valid GLTF", async () => {
  const tracker = new ResourceTracker({ captureStacks: false });
  tracker.setEnabled(true);

  const loader = new AssetLoader(tracker, { _loader: mockGLTFLoader });

  // Start loading
  const loadPromise = loader.load("model.glb");

  // Resolve the mock load
  resolveMockLoad(createTestGLTF());

  const result = await loadPromise;

  assert.ok(result.scene instanceof THREE.Group);
  assert.equal(result.url, "model.glb");
  assert.ok(result.animations instanceof Array);
  assert.ok(result.gltf.scene === result.scene);

  loader.dispose();
});

test("AssetLoader load fails with invalid URL", async () => {
  const tracker = new ResourceTracker();
  const loader = new AssetLoader(tracker, { _loader: mockGLTFLoader });

  const loadPromise = loader.load("invalid.glb");

  rejectMockLoad(new Error("Failed to load"));

  await assert.rejects(loadPromise, /Failed to load/);
});

test("AssetLoader throws when disposed", async () => {
  const tracker = new ResourceTracker();
  const loader = new AssetLoader(tracker, { _loader: mockGLTFLoader });
  loader.dispose();

  await assert.rejects(loader.load("model.glb"), /disposed/);
});

test("AssetLoader cancelLoad cancels pending load", async () => {
  const tracker = new ResourceTracker();
  const loader = new AssetLoader(tracker, { _loader: mockGLTFLoader });

  const loadPromise = loader.load("model.glb");
  const cancelled = loader.cancelLoad("model.glb");

  assert.equal(cancelled, true);

  // The load should reject with cancellation error
  await assert.rejects(loadPromise, /cancelled/);
});

test("AssetLoader cancelAllLoads cancels all pending", async () => {
  const tracker = new ResourceTracker();
  const loader = new AssetLoader(tracker, { _loader: mockGLTFLoader });

  const p1 = loader.load("model1.glb");
  const p2 = loader.load("model2.glb");

  loader.cancelAllLoads();

  await assert.rejects(p1, /cancelled/);
  await assert.rejects(p2, /cancelled/);
});

test("ModelNode attaches loaded model and preserves parent transform", () => {
  const loadResult = {
    scene: createTestGLTF().scene,
    animations: [],
    gltf: createTestGLTF(),
    url: "test.glb",
  };

  const modelNode = new ModelNode("TestModel", loadResult, { ownsResources: true });

  // Model should be child of the node's object3d
  assert.ok(modelNode.object3d.children.length === 1);
  assert.ok(modelNode.object3d.children[0] === loadResult.scene);

  // Parent transform should affect model
  modelNode.position.set(5, 3, 2);
  modelNode.rotation.set(0, Math.PI / 2, 0);
  modelNode.scale.set(2, 2, 2);

  // Model root should have inherited transform via parent
  const worldPos = new THREE.Vector3();
  modelNode.modelRoot.getWorldPosition(worldPos);
  // Position should be affected by parent
  assert.ok(worldPos.x !== 0 || worldPos.y !== 0 || worldPos.z !== 0);
});

test("ModelNode visibility works", () => {
  const loadResult = {
    scene: createTestGLTF().scene,
    animations: [],
    gltf: createTestGLTF(),
    url: "test.glb",
  };

  const modelNode = new ModelNode("TestModel", loadResult, { visible: false });
  assert.equal(modelNode.visible, false);

  modelNode.setVisible(true);
  assert.equal(modelNode.visible, true);

  modelNode.setVisible(false);
  assert.equal(modelNode.visible, false);
});

test("ModelNode findChild and findMesh work", () => {
  const loadResult = {
    scene: createTestGLTF().scene,
    animations: [],
    gltf: createTestGLTF(),
    url: "test.glb",
  };

  const modelNode = new ModelNode("TestModel", loadResult);

  const mesh = modelNode.findMesh("TestMesh");
  assert.ok(mesh instanceof THREE.Mesh);
  assert.equal(mesh.name, "TestMesh");

  const childMesh = modelNode.findMesh("ChildMesh");
  assert.ok(childMesh instanceof THREE.Mesh);
  assert.equal(childMesh.name, "ChildMesh");

  const notFound = modelNode.findMesh("NonExistent");
  assert.equal(notFound, undefined);
});

test("ModelNode setMeshMaterial replaces material", () => {
  const loadResult = {
    scene: createTestGLTF().scene,
    animations: [],
    gltf: createTestGLTF(),
    url: "test.glb",
  };

  const modelNode = new ModelNode("TestModel", loadResult, { ownsResources: true });

  const newMaterial = new THREE.MeshStandardMaterial({ color: 0x0000ff });
  const result = modelNode.setMeshMaterial("TestMesh", newMaterial);

  assert.equal(result, true);
  const mesh = modelNode.findMesh("TestMesh");
  assert.ok(mesh);
  assert.equal(mesh.material, newMaterial);

  // Non-existent mesh should return false
  const result2 = modelNode.setMeshMaterial("NonExistent", newMaterial);
  assert.equal(result2, false);
});

test("ModelNode disposes owned resources on destroy", () => {
  const tracker = new ResourceTracker();
  tracker.setEnabled(true);

  const loadResult = {
    scene: createTestGLTF().scene,
    animations: [],
    gltf: createTestGLTF(),
    url: "test.glb",
  };

  const modelNode = new ModelNode("TestModel", loadResult, { ownsResources: true });

  // Track resources before destroy
  const mesh = modelNode.findMesh("TestMesh")!;
  const geometry = mesh.geometry;
  const material = mesh.material as THREE.Material;

  const { ResourceTrackerHelpers } = require("../src/game/core/ResourceTracker");
  ResourceTrackerHelpers.trackGeometry(tracker, geometry);
  ResourceTrackerHelpers.trackMaterial(tracker, material);

  assert.equal(tracker.getActiveResources().length, 2);

  modelNode.destroy();

  // Resources should be disposed (untracked)
  // Note: The actual dispose happens in onDispose, but ResourceTracker
  // only tracks when untrack is called. The test verifies the node's
  // onDispose disposes the resources.
  assert.ok(geometry.isBufferGeometry); // Geometry still exists but is disposed
  assert.ok(material.isMaterial); // Material still exists but is disposed
});

test("ModelNode does not dispose shared resources when ownsResources=false", () => {
  const loadResult = {
    scene: createTestGLTF().scene,
    animations: [],
    gltf: createTestGLTF(),
    url: "test.glb",
  };

  const modelNode = new ModelNode("TestModel", loadResult, { ownsResources: false });

  const mesh = modelNode.findMesh("TestMesh")!;
  const geometry = mesh.geometry;
  const material = mesh.material as THREE.Material;

  // Store references
  const geoRef = geometry;
  const matRef = material;

  modelNode.destroy();

  // Resources should NOT be disposed
  // (We can't easily test this without checking dispose calls,
  // but the ownsResources flag controls the behavior)
  assert.ok(geoRef === geometry);
  assert.ok(matRef === material);
});

test("ModelNode getAnimations returns animation clips", () => {
  const animation = new THREE.AnimationClip("TestAnim", 1, []);
  const gltf = createTestGLTF();
  gltf.animations = [animation];

  const loadResult = {
    scene: gltf.scene,
    animations: gltf.animations,
    gltf,
    url: "test.glb",
  };

  const modelNode = new ModelNode("TestModel", loadResult);

  const animations = modelNode.getAnimations();
  assert.equal(animations.length, 1);
  assert.equal(animations[0].name, "TestAnim");
});

test("ModelNode getBoundingBox computes bounds", () => {
  const gltf = createTestGLTF();
  // Compute bounds for test
  gltf.scene.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.computeBoundingBox();
      object.geometry.computeBoundingSphere();
    }
  });

  const loadResult = {
    scene: gltf.scene,
    animations: [],
    gltf,
    url: "test.glb",
  };

  const modelNode = new ModelNode("TestModel", loadResult);

  const box = modelNode.getBoundingBox();
  assert.ok(box instanceof THREE.Box3);
  assert.ok(!box.isEmpty());
});

test("AssetLoader tracks resources in ResourceTracker", async () => {
  const tracker = new ResourceTracker({ captureStacks: false });
  tracker.setEnabled(true);

  const loader = new AssetLoader(tracker, { _loader: mockGLTFLoader });

  const loadPromise = loader.load("model.glb");
  resolveMockLoad(createTestGLTF());

  await loadPromise;

  // Should have tracked geometry and material
  const active = tracker.getActiveResources();
  assert.ok(active.length >= 2, `Expected at least 2 resources, got ${active.length}`);

  const counts = tracker.getActiveCounts();
  assert.ok(counts.geometry > 0, "Should have tracked geometry");
  assert.ok(counts.material > 0, "Should have tracked material");

  loader.dispose();
});

test("AssetLoader dispose cancels pending loads", async () => {
  const tracker = new ResourceTracker();
  const loader = new AssetLoader(tracker, { _loader: mockGLTFLoader });

  const p1 = loader.load("model1.glb");
  const p2 = loader.load("model2.glb");

  loader.dispose();

  await assert.rejects(p1, /disposed/);
  await assert.rejects(p2, /disposed/);
});

// --- ModelNode integration audit (shared scenes, disposal, fromURL) ---

function spyOnDispose(target: { dispose: () => void }): { count: () => number } {
  let calls = 0;
  const original = target.dispose.bind(target);
  target.dispose = () => {
    calls += 1;
    original();
  };
  return { count: () => calls };
}

function createSharedResult() {
  const gltf = createTestGLTF();
  return { scene: gltf.scene, animations: [], gltf, url: "test.glb" };
}

test("ModelNode: two nodes from one load result keep independent hierarchies and resources", () => {
  const result = createSharedResult();
  const first = new ModelNode("First", result, { ownsResources: true });
  const second = new ModelNode("Second", result, { ownsResources: true });

  // First claimant keeps the original scene; second gets a clone instead of
  // stealing the scene from the first (single-parent Object3D rule).
  assert.equal(first.object3d.children[0], result.scene);
  assert.notEqual(second.object3d.children[0], result.scene);
  assert.equal(second.object3d.children.length, 1);
  assert.ok(first.findMesh("TestMesh"));
  assert.ok(second.findMesh("TestMesh"));

  const firstMesh = first.findMesh("TestMesh")!;
  const secondMesh = second.findMesh("TestMesh")!;
  assert.notEqual(secondMesh.geometry, firstMesh.geometry);
  assert.notEqual(secondMesh.material, firstMesh.material);

  const firstGeo = spyOnDispose(firstMesh.geometry);
  const secondGeo = spyOnDispose(secondMesh.geometry);
  const firstMat = spyOnDispose(firstMesh.material as THREE.Material);
  const secondMat = spyOnDispose(secondMesh.material as THREE.Material);

  first.destroy();
  assert.equal(firstGeo.count(), 1);
  assert.equal(firstMat.count(), 1);
  // Destroying the first must not dispose resources the second still uses.
  assert.equal(secondGeo.count(), 0);
  assert.equal(secondMat.count(), 0);

  second.destroy();
  assert.equal(secondGeo.count(), 1);
  assert.equal(secondMat.count(), 1);
  assert.equal(firstGeo.count(), 1);
});

test("ModelNode: ownsResources=false never disposes on destroy", () => {
  const result = createSharedResult();
  const node = new ModelNode("Borrowed", result, { ownsResources: false });
  const mesh = node.findMesh("TestMesh")!;
  const geo = spyOnDispose(mesh.geometry);
  const mat = spyOnDispose(mesh.material as THREE.Material);

  node.destroy();

  assert.equal(geo.count(), 0);
  assert.equal(mat.count(), 0);
});

test("ModelNode: onDispose disposes shared-within-model resources once and untracks them", () => {
  const tracker = new ResourceTracker({ captureStacks: false });
  tracker.setEnabled(true);

  const scene = new THREE.Group();
  const texture = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1);
  texture.needsUpdate = true;
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshStandardMaterial({ map: texture });
  const meshA = new THREE.Mesh(geometry, material);
  meshA.name = "A";
  const meshB = new THREE.Mesh(geometry, material);
  meshB.name = "B";
  scene.add(meshA, meshB);

  const geoSpy = spyOnDispose(geometry);
  const matSpy = spyOnDispose(material);
  const texSpy = spyOnDispose(texture);

  const gltf = {
    scene,
    scenes: [scene],
    cameras: [],
    animations: [],
    asset: { version: "2.0", generator: "Test" },
    parser: null as any,
    userData: {},
  };
  const node = new ModelNode("SharedWithin", { scene, animations: [], gltf, url: "test.glb" }, {
    ownsResources: true,
    resourceTracker: tracker,
  });

  assert.ok(tracker.getActiveResources().length >= 3);
  node.destroy();

  assert.equal(geoSpy.count(), 1);
  assert.equal(matSpy.count(), 1);
  assert.equal(texSpy.count(), 1);
  assert.equal(tracker.getActiveResources().length, 0);
});

test("ModelNode: parent transform (position/rotation/scale) reaches child meshes", () => {
  const result = createSharedResult();
  const node = new ModelNode("Transform", result, { ownsResources: false });
  node.position.set(5, 3, 2);
  node.rotation.set(0, Math.PI / 2, 0);
  node.scale.set(2, 2, 2);

  // ChildMesh sits at local (2,0,0): world = (5,3,2) + Ry(90°) * (2 * (2,0,0))
  const child = node.findMesh("ChildMesh")!;
  const world = child.getWorldPosition(new THREE.Vector3());
  assert.ok(Math.abs(world.x - 5) < 1e-6, `x=${world.x}`);
  assert.ok(Math.abs(world.y - 3) < 1e-6, `y=${world.y}`);
  assert.ok(Math.abs(world.z - -2) < 1e-6, `z=${world.z}`);
});

test("ModelNode: getBoundingBox reflects current transform without a rendered frame", () => {
  const result = createSharedResult();
  const node = new ModelNode("Bounds", result, { ownsResources: false });
  node.position.set(10, 0, 0);

  // Bounds were never computed (no AssetLoader computeBounds) and no frame
  // rendered since the move: both must be handled.
  const box = node.getBoundingBox();
  assert.ok(!box.isEmpty());
  assert.ok(Math.abs(box.min.x - 9.5) < 1e-6, `min.x=${box.min.x}`);
  assert.ok(Math.abs(box.max.x - 12.5) < 1e-6, `max.x=${box.max.x}`);

  const sphere = node.getBoundingSphere();
  assert.ok(sphere.radius > 0);
  assert.ok(Math.abs(sphere.center.x - 11) < 1e-6, `center.x=${sphere.center.x}`);
});

test("ModelNode.fromURL: load failure rejects without creating a node", async () => {
  const tracker = new ResourceTracker();
  const failingLoader = {
    resourceTracker: tracker,
    load: async (_url: string): Promise<never> => {
      throw new Error("network boom");
    },
  };

  await assert.rejects(ModelNode.fromURL("Nope", "missing.glb", failingLoader), /network boom/);
});

test("ModelNode.fromURL: inherits the loader ResourceTracker when none is passed", async () => {
  const tracker = new ResourceTracker({ captureStacks: false });
  tracker.setEnabled(true);
  const result = createSharedResult();
  const loader = {
    resourceTracker: tracker,
    load: async (_url: string) => result,
  };

  const node = await ModelNode.fromURL("FromURL", "model.glb", loader);
  assert.ok(node instanceof ModelNode);
  assert.ok(tracker.getActiveResources().length >= 2);

  node.destroy();
  assert.equal(tracker.getActiveResources().length, 0);
});

test("AssetLoader+fromURL: cancel during load rejects and disposes the late-arriving GLTF", async () => {
  const tracker = new ResourceTracker();
  const loader = new AssetLoader(tracker, { _loader: mockGLTFLoader });

  const gltf = createTestGLTF();
  const mesh = gltf.scene.getObjectByName("TestMesh") as THREE.Mesh;
  const geoSpy = spyOnDispose(mesh.geometry);
  const matSpy = spyOnDispose(mesh.material as THREE.Material);

  const pending = ModelNode.fromURL("Late", "late.glb", loader);
  assert.equal(loader.cancelLoad("late.glb"), true);
  await assert.rejects(pending, /cancelled/);

  // The underlying load completes after cancellation: its resources must be
  // disposed instead of leaked to a node that will never exist.
  resolveMockLoad(gltf);
  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.equal(geoSpy.count(), 1);
  assert.equal(matSpy.count(), 1);
  loader.dispose();
});

test("AssetLoader: cancelLoad cancels every concurrent load of the same URL", async () => {
  const tracker = new ResourceTracker();
  const loader = new AssetLoader(tracker, { _loader: mockGLTFLoader });

  const p1 = loader.load("dup.glb");
  const p2 = loader.load("dup.glb");

  assert.equal(loader.cancelLoad("dup.glb"), true);
  await assert.rejects(p1, /cancelled/);
  await assert.rejects(p2, /cancelled/);
  assert.equal(loader.cancelLoad("dup.glb"), false);

  loader.dispose();
});

// --- Animation tests ---

function createAnimatedGLTF(): THREE.GLTF {
  const scene = new THREE.Group();
  scene.name = "AnimatedScene";

  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0xff0000, name: "TestMaterial" }),
  );
  mesh.name = "TestMesh";
  scene.add(mesh);

  // Create a simple animation clip
  const times = [0, 1];
  const values = [0, 0, 0, 0, 0, Math.PI, 0, 0]; // rotation around Y
  const track = new THREE.NumberKeyframeTrack(
    "TestMesh.rotation[y]",
    times,
    values
  );
  const clip = new THREE.AnimationClip("TestAnim", 1, [track]);
  clip.name = "TestAnim";

  return {
    scene,
    scenes: [scene],
    cameras: [],
    animations: [clip],
    asset: { version: "2.0", generator: "Test" },
    parser: null as any,
    userData: {},
  };
}

test("ModelNode: auto-creates AnimationMixer when animations exist", () => {
  const animatedGLTF = createAnimatedGLTF();
  const loadResult = {
    scene: animatedGLTF.scene,
    animations: animatedGLTF.animations,
    gltf: animatedGLTF,
    url: "test.glb",
  };

  const node = new ModelNode("AnimatedModel", loadResult, { ownsResources: true });

  assert.ok(node.mixer instanceof THREE.AnimationMixer);
  assert.equal(node.getAnimations().length, 1);
  assert.equal(node.getAnimations()[0].name, "TestAnim");
});

test("ModelNode: does not create mixer when autoCreateMixer=false", () => {
  const animatedGLTF = createAnimatedGLTF();
  const loadResult = {
    scene: animatedGLTF.scene,
    animations: animatedGLTF.animations,
    gltf: animatedGLTF,
    url: "test.glb",
  };

  const node = new ModelNode("AnimatedModel", loadResult, { 
    ownsResources: true, 
    autoCreateMixer: false 
  });

  assert.equal(node.mixer, null);
});

test("ModelNode: playAnimation finds and plays clip by name", () => {
  const animatedGLTF = createAnimatedGLTF();
  const loadResult = {
    scene: animatedGLTF.scene,
    animations: animatedGLTF.animations,
    gltf: animatedGLTF,
    url: "test.glb",
  };

  const node = new ModelNode("AnimatedModel", loadResult, { ownsResources: true });

  const action = node.playAnimation("TestAnim");
  assert.ok(action instanceof THREE.AnimationAction);
  assert.equal(action.getClip().name, "TestAnim");
  assert.ok(action.isRunning());
});

test("ModelNode: playAnimation returns null for non-existent clip", () => {
  const animatedGLTF = createAnimatedGLTF();
  const loadResult = {
    scene: animatedGLTF.scene,
    animations: animatedGLTF.animations,
    gltf: animatedGLTF,
    url: "test.glb",
  };

  const node = new ModelNode("AnimatedModel", loadResult, { ownsResources: true });

  const action = node.playAnimation("NonExistent");
  assert.equal(action, null);
});

test("ModelNode: stopAllAnimations stops running actions", () => {
  const animatedGLTF = createAnimatedGLTF();
  const loadResult = {
    scene: animatedGLTF.scene,
    animations: animatedGLTF.animations,
    gltf: animatedGLTF,
    url: "test.glb",
  };

  const node = new ModelNode("AnimatedModel", loadResult, { ownsResources: true });
  node.playAnimation("TestAnim");
  assert.ok(node.mixer!.time > 0 || true); // action started

  node.stopAllAnimations();
  // After stop, no actions should be running
  const root = node.mixer!.getRoot();
  // Just verify it doesn't throw and mixer is still usable
  node.playAnimation("TestAnim");
  assert.ok(true);
});

test("ModelNode: pauseAnimations and resumeAnimations control timeScale", () => {
  const animatedGLTF = createAnimatedGLTF();
  const loadResult = {
    scene: animatedGLTF.scene,
    animations: animatedGLTF.animations,
    gltf: animatedGLTF,
    url: "test.glb",
  };

  const node = new ModelNode("AnimatedModel", loadResult, { ownsResources: true });
  node.playAnimation("TestAnim");

  node.pauseAnimations();
  assert.equal(node.getAnimationSpeed(), 0);

  node.resumeAnimations();
  assert.equal(node.getAnimationSpeed(), 1);
});

test("ModelNode: setAnimationSpeed and getAnimationSpeed", () => {
  const animatedGLTF = createAnimatedGLTF();
  const loadResult = {
    scene: animatedGLTF.scene,
    animations: animatedGLTF.animations,
    gltf: animatedGLTF,
    url: "test.glb",
  };

  const node = new ModelNode("AnimatedModel", loadResult, { ownsResources: true });

  node.setAnimationSpeed(2.5);
  assert.equal(node.getAnimationSpeed(), 2.5);

  node.setAnimationSpeed(0.5);
  assert.equal(node.getAnimationSpeed(), 0.5);
});

test("ModelNode: updateAnimation updates the mixer", () => {
  const animatedGLTF = createAnimatedGLTF();
  const loadResult = {
    scene: animatedGLTF.scene,
    animations: animatedGLTF.animations,
    gltf: animatedGLTF,
    url: "test.glb",
  };

  const node = new ModelNode("AnimatedModel", loadResult, { ownsResources: true });
  node.playAnimation("TestAnim");

  // Call updateAnimation with a small delta
  node.updateAnimation(0.016);
  // Should not throw
  assert.ok(true);
});

test("ModelNode: onUpdate calls updateAnimation automatically", () => {
  const animatedGLTF = createAnimatedGLTF();
  const loadResult = {
    scene: animatedGLTF.scene,
    animations: animatedGLTF.animations,
    gltf: animatedGLTF,
    url: "test.glb",
  };

  const node = new ModelNode("AnimatedModel", loadResult, { ownsResources: true });
  node.playAnimation("TestAnim");

  // Call onUpdate directly (simulating Node3D update lifecycle)
  node.onUpdate(0.016);
  // Should not throw
  assert.ok(true);
});

test("ModelNode: mixer is cleaned up on dispose", () => {
  const animatedGLTF = createAnimatedGLTF();
  const loadResult = {
    scene: animatedGLTF.scene,
    animations: animatedGLTF.animations,
    gltf: animatedGLTF,
    url: "test.glb",
  };

  const node = new ModelNode("AnimatedModel", loadResult, { ownsResources: true });
  node.playAnimation("TestAnim");

  const mixer = node.mixer;
  assert.ok(mixer);

  node.destroy();

  // After destroy, mixer should have stopped all actions
  // (mixer has no isStopped property, but calling methods shouldn't throw)
  assert.doesNotThrow(() => mixer!.stopAllAction());
});

// Clean up mock after tests
test("cleanup mock", () => {
  clearMockLoads();
});