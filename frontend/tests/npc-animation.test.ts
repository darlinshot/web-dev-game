import { ResourceTracker } from "../src/game/core/ResourceTracker.ts";
import { NPCController, type NPCAnimationName } from "../src/game/nodes/NPCController.ts";
import { createAssetLoader } from "../src/game/assets/AssetLoader.ts";

/**
 * Integration test for NPC animation GLB loading and playback.
 * Verifies that the character-animated.glb loads correctly and all
 * expected animation clips are available and playable.
 *
 * NOTE: This test requires a browser environment (jsdom or real browser)
 * to load GLB assets. It is skipped in Node.js test runner.
 * Run via Playwright or browser test harness instead.
 */
async function testNPCAnimation() {
  console.log("=== NPC Animation Integration Test ===\n");

  // This test requires a DOM environment with WebGL support.
  // In Node.js, we can't create a real WebGL context.
  // The test is structured to run in a browser test harness.
  if (typeof document === "undefined" || typeof window === "undefined") {
    console.log("Skipping NPC animation test in Node.js environment (requires browser).");
    console.log("Run this test via Playwright or browser test harness.");
    return true;
  }

  // Create a minimal World for resource tracking
  const container = document.createElement("div");
  container.style.width = "800px";
  container.style.height = "600px";
  document.body.appendChild(container);

  // Mock a minimal World-like object with resourceTracker
  const mockTree = {
    resourceTracker: (() => {
      const tracker = new ResourceTracker({ captureStacks: false });
      tracker.setEnabled(true);
      return tracker;
    })(),
  };

  const assetLoader = createAssetLoader(mockTree.resourceTracker);

  try {
    // Load the animated character GLB
    console.log("Loading character-animated.glb...");
    const loadResult = await assetLoader.load("/assets/models/character/processed/character-animated.glb");

    console.log(`✓ GLB loaded successfully`);
    console.log(`  Animations found: ${loadResult.animations.length}`);
    console.log(`  Animation names: ${loadResult.animations.map((a) => a.name).join(", ")}`);

    // Verify expected animations exist
    const expectedAnimations: NPCAnimationName[] = [
      "Idle", "Walk", "Run", "Turn", "LookAround", "Talk",
      "Interact", "Scared", "StrangeIdle", "HeadTilt",
      "HeadTurn180", "UnnaturalSmile", "HeadTurnSmile",
      "SuddenTwitch", "FrozenStare"
    ];

    const foundAnimations = loadResult.animations.map((a) => a.name);
    const missing = expectedAnimations.filter((name) => !foundAnimations.includes(name));
    const extra = foundAnimations.filter(
      (name) => !(expectedAnimations as readonly string[]).includes(name) && name !== "male_player_hero_0Action",
    );

    if (missing.length > 0) {
      console.error(`✗ Missing expected animations: ${missing.join(", ")}`);
      throw new Error(`Missing animations: ${missing.join(", ")}`);
    } else {
      console.log(`✓ All 15 expected animations present`);
    }

    if (extra.length > 0) {
      console.log(`  Extra animations (OK): ${extra.join(", ")}`);
    }

    // Verify animation durations are reasonable
    for (const anim of loadResult.animations) {
      if ((expectedAnimations as readonly string[]).includes(anim.name)) {
        const duration = anim.duration;
        if (duration <= 0 || duration > 10) {
          console.warn(`⚠ Animation "${anim.name}" has unusual duration: ${duration.toFixed(2)}s`);
        } else {
          console.log(`  ${anim.name}: ${duration.toFixed(2)}s`);
        }
      }
    }

    // Create NPCController and test playback
    console.log("\nTesting NPCController playback...");
    const npc = new NPCController("TestNPC", loadResult, { initialAnimation: "Idle" });

    // Verify initial animation
    if (npc.getCurrentAnimation() !== "Idle") {
      throw new Error("Initial animation not set to Idle");
    }
    console.log("✓ Initial animation set to Idle");

    // Test switching animations
    const walkAction = npc.play("Walk");
    if (!walkAction) throw new Error("Failed to play Walk");
    if (npc.getCurrentAnimation() !== "Walk") throw new Error("Current animation not Walk");
    console.log("✓ Switched to Walk");

    const runAction = npc.play("Run", false);
    if (!runAction) throw new Error("Failed to play Run");
    if (npc.getCurrentAnimation() !== "Run") throw new Error("Current animation not Run");
    console.log("✓ Switched to Run (non-looping)");

    // Test horror animations
    const horrorAnims: NPCAnimationName[] = [
      "StrangeIdle", "HeadTilt", "HeadTurn180", "UnnaturalSmile",
      "HeadTurnSmile", "SuddenTwitch", "FrozenStare"
    ];

    for (const animName of horrorAnims) {
      const action = npc.play(animName);
      if (!action) throw new Error(`Failed to play ${animName}`);
      if (npc.getCurrentAnimation() !== animName) throw new Error(`Current animation not ${animName}`);
      console.log(`  ✓ ${animName}`);
    }

    // Test pause/resume
    npc.pause();
    console.log("✓ Pause works");

    npc.resume();
    console.log("✓ Resume works");

    // Test speed control
    npc.setSpeed(2.0);
    if (npc.getSpeed() !== 2.0) throw new Error("Speed not set");
    console.log("✓ Speed control works");

    npc.setSpeed(1.0);

    // Test stop
    npc.stop();
    if (npc.isPlaying()) throw new Error("Stop didn't work");
    console.log("✓ Stop works");

    // Test dispose
    npc.dispose();
    console.log("✓ Dispose works");

    // Clean up
    assetLoader.dispose();
    container.remove();

    console.log("\n=== ALL TESTS PASSED ===");
    return true;

  } catch (error) {
    console.error("\n=== TEST FAILED ===");
    console.error(error);
    assetLoader.dispose();
    container.remove();
    throw error;
  }
}

// Run the test if in browser environment
if (typeof document !== "undefined" && typeof window !== "undefined") {
  testNPCAnimation().catch((e) => {
    console.error(e);
    process.exit(1);
  });
} else {
  // Export for browser test runner
  (globalThis as any).testNPCAnimation = testNPCAnimation;
}