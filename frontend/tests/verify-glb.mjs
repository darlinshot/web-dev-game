import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import * as fs from "fs";
import * as path from "path";

/**
 * Standalone verification script for the NPC animated GLB.
 * Run with: bun tests/verify-glb.mjs
 */

const GLB_PATH = path.resolve("/mnt/D/Projects/web-dev-game/frontend/public/assets/models/character/processed/character-animated.glb");

async function verifyGLB() {
  console.log("=== NPC Animated GLB Verification ===\n");
  console.log(`Loading: ${GLB_PATH}`);

  if (!fs.existsSync(GLB_PATH)) {
    console.error(`✗ File not found: ${GLB_PATH}`);
    process.exit(1);
  }

  const stats = fs.statSync(GLB_PATH);
  console.log(`File size: ${(stats.size / 1024).toFixed(1)} KB`);

  // Create loader
  const loader = new GLTFLoader();
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.6/");
  loader.setDRACOLoader(dracoLoader);

  try {
    // Load using file:// URL
    const fileUrl = "file://" + GLB_PATH;
    const gltf = await loader.loadAsync(fileUrl);
    console.log(`\n✓ GLB loaded successfully`);

    // Check animations
    console.log(`\nAnimations found: ${gltf.animations.length}`);
    for (const anim of gltf.animations) {
      console.log(`  - ${anim.name}: ${anim.duration.toFixed(2)}s, ${anim.tracks.length} tracks`);
    }

    // Verify expected animations
    const expectedAnimations = [
      "Idle", "Walk", "Run", "Turn", "LookAround", "Talk",
      "Interact", "Scared", "StrangeIdle", "HeadTilt",
      "HeadTurn180", "UnnaturalSmile", "HeadTurnSmile",
      "SuddenTwitch", "FrozenStare"
    ];

    const foundNames = gltf.animations.map((a) => a.name);
    const missing = expectedAnimations.filter((name) => !foundNames.includes(name));
    const extra = foundNames.filter((name) => !expectedAnimations.includes(name) && name !== "male_player_hero_0Action");

    if (missing.length > 0) {
      console.error(`\n✗ MISSING animations: ${missing.join(", ")}`);
      process.exit(1);
    } else {
      console.log(`\n✓ All 15 expected animations present`);
    }

    if (extra.length > 0) {
      console.log(`  Extra animations: ${extra.join(", ")}`);
    }

    // Verify animation durations
    console.log(`\nAnimation durations:`);
    for (const anim of gltf.animations) {
      if (expectedAnimations.includes(anim.name)) {
        const duration = anim.duration;
        const status = duration > 0 && duration < 10 ? "✓" : "⚠";
        console.log(`  ${status} ${anim.name}: ${duration.toFixed(2)}s`);
      }
    }

    // Check skeleton
    console.log(`\nSkeleton check:`);
    gltf.scene.traverse((obj) => {
      if (obj.isSkinnedMesh) {
        console.log(`  SkinnedMesh: ${obj.name}`);
        console.log(`    Skeleton: ${obj.skeleton ? obj.skeleton.bones.length + " bones" : "none"}`);
        console.log(`    Geometry: ${obj.geometry.attributes.position.count} vertices`);
      }
    });

    // Check for jaw bone
    let jawFound = false;
    gltf.scene.traverse((obj) => {
      if (obj.isBone && obj.name === "jaw") {
        jawFound = true;
        console.log(`\n✓ Jaw bone found: ${obj.name}`);
      }
    });
    if (!jawFound) {
      console.warn(`\n⚠ Jaw bone not found in exported GLB`);
    }

    // Check morph targets
    gltf.scene.traverse((obj) => {
      if (obj.isSkinnedMesh && obj.morphTargetInfluences) {
        console.log(`\nMorph targets on ${obj.name}: ${obj.morphTargetInfluences.length}`);
        if (obj.morphTargetDictionary) {
          console.log(`  Target names: ${Object.keys(obj.morphTargetDictionary).join(", ")}`);
        }
      }
    });

    // Test AnimationMixer playback
    console.log(`\nTesting AnimationMixer...`);
    const mixer = new THREE.AnimationMixer(gltf.scene);
    for (const anim of gltf.animations) {
      if (expectedAnimations.includes(anim.name)) {
        const action = mixer.clipAction(anim);
        action.play();
        mixer.update(0.016); // One frame at 60fps
        action.stop();
        console.log(`  ✓ ${anim.name} plays without error`);
      }
    }

    // Clean up
    mixer.uncacheRoot(gltf.scene);
    gltf.scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) mat.dispose();
      }
    });

    console.log(`\n=== ALL VERIFICATIONS PASSED ===`);
    return true;

  } catch (error) {
    console.error(`\n✗ VERIFICATION FAILED: ${error.message}`);
    console.error(error.stack);
    process.exit(1);
  }
}

verifyGLB();