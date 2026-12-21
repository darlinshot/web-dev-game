import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { MonsterShowcase } from "../src/game/nodes/MonsterShowcase.ts";
import { createAssetLoader, type AssetLoader } from "../src/game/assets/AssetLoader.ts";
import { ResourceTracker } from "../src/game/core/ResourceTracker.ts";
import { Node } from "../src/game/core/Node.ts";

/** Narrow view of the showcase's internal loader for lifecycle assertions. */
interface ShowcaseInternals {
  assetLoader: AssetLoader | null;
}

function readAssetLoader(showcase: MonsterShowcase): AssetLoader | null {
  return (showcase as unknown as ShowcaseInternals).assetLoader;
}

/** Attach a node through the public Node tree API with a minimal tree stub. */
function attachToMockTree(child: Node): void {
  const root = new Node("MockTreeRoot");
  Object.assign(root, { _tree: { resourceTracker: null } });
  root.addChild(child);
}

describe("MonsterShowcase", () => {
  let showcase: MonsterShowcase;

  beforeEach(() => {
    showcase = new MonsterShowcase("TestMonsterShowcase");
    attachToMockTree(showcase);
  });

  afterEach(() => {
    showcase.destroy();
  });

  it("should not create AssetLoader before entering tree (tree is null)", () => {
    const freshShowcase = new MonsterShowcase("FreshShowcase");
    assert.equal(
      readAssetLoader(freshShowcase),
      null,
      "AssetLoader should be null before entering tree",
    );
    freshShowcase.destroy();
  });

  it("should not crash when created with null tree", () => {
    const standaloneShowcase = new MonsterShowcase("StandaloneShowcase");
    assert.ok(standaloneShowcase);
    standaloneShowcase.destroy();
  });

  it("should create AssetLoader when entering the tree", () => {
    assert.ok(
      readAssetLoader(showcase) !== null,
      "AssetLoader should be created on enter",
    );
  });

  it("should dispose AssetLoader on destroy", () => {
    const assetLoader = readAssetLoader(showcase);
    assert.ok(assetLoader !== null);

    showcase.destroy();

    assert.equal(
      assetLoader.disposed,
      true,
      "AssetLoader should be disposed after destroy",
    );
  });
});

describe("createAssetLoader", () => {
  it("should accept a null tracker (loaders may run without leak tracking)", () => {
    const loader = createAssetLoader(null);
    assert.ok(loader);
    assert.equal(loader.resourceTracker, null);
    loader.dispose();
  });

  it("should return AssetLoader when given valid object with resourceTracker", () => {
    const tracker = new ResourceTracker({ captureStacks: false });
    tracker.setEnabled(true);
    const loader = createAssetLoader(tracker);
    assert.ok(loader);
    assert.ok(typeof loader.load === "function");
    assert.ok(typeof loader.dispose === "function");
    loader.dispose();
  });
});
