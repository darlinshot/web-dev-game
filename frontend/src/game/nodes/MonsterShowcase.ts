import * as THREE from "three";
import { Node } from "../core/Node.ts";
import { MonsterController, type MonsterAnimationName, isLoopingMonsterAnimation } from "./MonsterController.ts";
import { createAssetLoader, disposeGLTFResources } from "../assets/AssetLoader.ts";

/**
 * MonsterShowcase - A node that spawns a monster and automatically plays
 * all 17 animation clips in sequence, looping forever.
 * 
 * This is a temporary visual test for the monster animation library.
 * It does not implement any AI or gameplay behavior.
 */
export class MonsterShowcase extends Node {
  private monster: MonsterController | null = null;
  private assetLoader: ReturnType<typeof createAssetLoader> | null = null;
  private loadToken = 0;
  
  // Animation sequence configuration
  private readonly animationSequence: MonsterAnimationName[] = [
    "Idle",
    "HeavyBreathing",
    "HeadTilt",
    "SuddenTwitch",
    "UnnaturalPose",
    "FrozenStare",
    "Walk",
    "Stalk",
    "Run",
    "Charge",
    "Turn",
    "LookAround",
    "Listen",
    "Search",
    "Investigate",
    "Attack",
    "GrabKill",
  ];
  
  private currentSequenceIndex = 0;
  private clipElapsed = 0;
  private isTransitioning = false;
  private initialPosition = new THREE.Vector3();
  private initialRotation = new THREE.Euler();
  private initialScale = new THREE.Vector3();
  
  /** Player character visual height (from Character.ts: capsule radius 0.4, length 0.8, spheres extend to ~1.6 total). */
  private readonly PLAYER_HEIGHT = 1.6;
  /** Target monster height: 1.1x player height. */
  private readonly TARGET_MONSTER_HEIGHT = this.PLAYER_HEIGHT * 1.1; // 1.76 units
  
  // Calculated at runtime after measuring the loaded monster's skinned bounds.
  private monsterScale = 1.0;
  
  // Monster position: forecourt strip between the store front (z=-13.6) and
  // the canopy (z=-4.5). The player spawns inside the store at (8.5, 0, -22);
  // a raycast from that camera to the lane center (x=5.83) is blocked by solid
  // interior walls and the front door. The only unobstructed sightline into
  // the forecourt passes through the right storefront window, so the monster
  // is placed just beyond it (about 12 degrees right of the starting view).
  // This keeps the spawn and station geometry untouched. The chosen spot
  // keeps the head and torso clear of the window frame and wall mullions.
  // Y offset (3.99) places the feet on the ground (mesh origin is above feet).
  private readonly MONSTER_POSITION = new THREE.Vector3(12, 3.99, -5);

  // Face toward player spawn at (8.5, 0, -22).
  // dx = 8.5 - 12 = -3.5, dz = -22 - (-5) = -17
  // rotation.y = atan2(dx, -dz) = atan2(-3.5, 17) to face the player.
  private readonly MONSTER_ROTATION_Y = Math.atan2(-3.5, 17);
  
  // Durations for looping clips (in seconds) - approximate preview durations
  private readonly loopingPreviewDurations: ReadonlyMap<MonsterAnimationName, number> = new Map([
    ["Idle", 4.0],
    ["HeavyBreathing", 4.0],
    ["FrozenStare", 4.0],
    ["Walk", 4.0],
    ["Stalk", 4.0],
    ["Run", 3.0],
    ["LookAround", 5.0],
    ["Search", 4.0],
  ]);
  
  // Animation clip actual durations (from GLB metadata) - fallback values
  private readonly clipDurations: ReadonlyMap<MonsterAnimationName, number> = new Map([
    ["Idle", 2.5],
    ["HeavyBreathing", 3.33],
    ["HeadTilt", 1.67],
    ["SuddenTwitch", 0.63],
    ["UnnaturalPose", 2.08],
    ["FrozenStare", 2.5],
    ["Walk", 1.25],
    ["Stalk", 1.67],
    ["Run", 1.0],
    ["Charge", 1.25],
    ["Turn", 1.25],
    ["LookAround", 2.5],
    ["Listen", 1.67],
    ["Search", 2.08],
    ["Investigate", 2.0],
    ["Attack", 1.25],
    ["GrabKill", 1.67],
  ]);

  constructor(name: string = "MonsterShowcase") {
    super(name);
  }

  protected override onEnter(): void {
    super.onEnter();
    // Tree is now available; create the asset loader
    this.assetLoader = createAssetLoader(this.tree?.resourceTracker ?? null);
    // Invalidate loads from any earlier entry before starting a new one.
    const token = ++this.loadToken;
    void this.loadMonster(token);
  }

  protected override async onReady(): Promise<void> {
    await super.onReady();
    // loadMonster already started in onEnter; onReady waits for it to complete if needed
  }

  private async loadMonster(token: number): Promise<void> {
    const loader = this.assetLoader;
    if (!loader) {
      console.error("MonsterShowcase: AssetLoader not initialized");
      return;
    }
    const tracker = loader.resourceTracker;
    try {
      const loadResult = await loader.load(
        "/assets/models/monster/processed/monster-animated.glb"
      );

      // Disposal may have happened while the GLB was in flight. The loader
      // no longer owns this resolved result, so release it here instead of
      // attaching a monster to a dead node.
      if (token !== this.loadToken || this.isDestroyed) {
        disposeGLTFResources(loadResult.gltf, tracker);
        return;
      }

      this.monster = new MonsterController("MonsterShowcase", loadResult, {
        initialAnimation: "Idle",
        fadeDuration: 0.3,
      });
      
      const modelNode = this.monster.getModelNode();
      this.addChild(modelNode);

      // Measure the *skinned* bounds at the first Idle pose. The processed GLB
      // stores its vertices in a bind pose whose extents (~380k units tall) are
      // completely different from the posed character (~931 units tall), so
      // ModelNode.getBoundingBox() (raw geometry) yields a scale ~400x too
      // small. Idle starts with a fade-in (zero weight at t=0), so finish the
      // fade before sampling: an unevaluated action leaves the skeleton in its
      // raw bind pose and would produce the same wrong measurement. No bone
      // inverse or bind matrix is changed here.
      const mixer = modelNode.getAnimationMixer();
      const idleClip = modelNode.getAnimations().find((clip) => clip.name === "Idle");
      const idleAction = idleClip ? mixer?.clipAction(idleClip) : null;
      idleAction?.stopFading();
      idleAction?.setEffectiveWeight(1);
      mixer?.update(0);
      const bounds = this.measureSkinnedBounds(modelNode.object3d);
      const monsterHeight = bounds.max.y - bounds.min.y;
      if (!Number.isFinite(monsterHeight) || monsterHeight <= 0) {
        console.error("MonsterShowcase: Could not measure monster bounds");
        return;
      }
      this.monsterScale = this.TARGET_MONSTER_HEIGHT / monsterHeight;

      // The GLB is bound with its own inverse-bind matrices and identity bind
      // matrix. Scaling the parent transform is enough to resize it; calling
      // bind()/calculateInverses() here would bake an animated pose into the
      // bind pose and tear the mesh apart.

      // Keep MONSTER_POSITION unchanged and place the feet on the ground by
      // offsetting the model *inside* the scaled container. A Y offset is
      // unaffected by the container's Y rotation.
      const feetYAfterScale = bounds.min.y * this.monsterScale;
      modelNode.modelRoot.position.y =
        -(this.MONSTER_POSITION.y + feetYAfterScale) / this.monsterScale;

      const monsterObject = this.monster.getObject3D();

      // Position in forecourt, visible from player spawn (8.5, -22) facing store
      monsterObject.position.copy(this.MONSTER_POSITION);
      monsterObject.rotation.y = this.MONSTER_ROTATION_Y;
      monsterObject.scale.setScalar(this.monsterScale);
      
      // Store initial transform for root motion reset
      this.initialPosition.copy(monsterObject.position);
      this.initialRotation.copy(monsterObject.rotation);
      this.initialScale.copy(monsterObject.scale);
      
      // Ensure the model is visible and casts/receives shadows
      const modelRoot = modelNode.object3d;
      modelRoot.traverse((obj: THREE.Object3D) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          // Convert materials to MeshStandardMaterial for proper lighting
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          const newMats = mats.map((mat) => {
            if (mat instanceof THREE.MeshStandardMaterial) return mat;
            // Convert MeshBasicMaterial or other to MeshStandardMaterial
            const newMat = new THREE.MeshStandardMaterial({
              color: mat.color?.clone() ?? new THREE.Color(0xffffff),
              map: mat.map ?? null,
              normalMap: mat.normalMap ?? null,
              roughnessMap: mat.roughnessMap ?? null,
              metalnessMap: mat.metalnessMap ?? null,
              emissiveMap: mat.emissiveMap ?? null,
              alphaMap: mat.alphaMap ?? null,
              aoMap: mat.aoMap ?? null,
              roughness: mat.roughness ?? 0.9,
              metalness: mat.metalness ?? 0.1,
              emissive: mat.emissive?.clone() ?? new THREE.Color(0x000000),
              emissiveIntensity: mat.emissiveIntensity ?? 1,
              transparent: mat.transparent ?? false,
              opacity: mat.opacity ?? 1,
              side: mat.side ?? THREE.FrontSide,
              depthTest: mat.depthTest ?? true,
              depthWrite: mat.depthWrite ?? true,
            });
            // Dispose old material if it was basic
            if (mat instanceof THREE.MeshBasicMaterial) {
              mat.dispose();
            }
            return newMat;
          });
          obj.material = newMats.length === 1 ? newMats[0] : newMats;
        }
      });
      
      console.log(`MonsterShowcase: Monster loaded - height ${this.TARGET_MONSTER_HEIGHT.toFixed(2)}, scale ${this.monsterScale.toFixed(6)}`);
      
    } catch (error) {
      // Expected during StrictMode remount / fast exit: disposing the loader
      // cancels its in-flight GLB. That is not a load failure worth an error.
      if (error instanceof Error && error.message.startsWith("Load cancelled:")) {
        console.info("MonsterShowcase: Monster load cancelled", error.message);
        return;
      }
      console.error("MonsterShowcase: Failed to load monster", error);
    }
  }

  /**
   * World-space bounds of the currently posed (skinned) model.
   *
   * SkinnedMesh.computeBoundingBox() evaluates the skinning matrices, so this
   * reflects the animation pose rather than the GLB's raw bind-pose geometry.
   * It is used only for one-time sizing/ground placement; no bind matrices or
   * bone inverses are changed.
   */
  private measureSkinnedBounds(root: THREE.Object3D): THREE.Box3 {
    const bounds = new THREE.Box3();
    this.tree?.scene.updateMatrixWorld(true);
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      let box: THREE.Box3 | null = null;
      if (obj instanceof THREE.SkinnedMesh) {
        obj.skeleton.update();
        obj.computeBoundingBox();
        box = obj.boundingBox;
      } else {
        if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
        box = obj.geometry.boundingBox;
      }
      if (box && !box.isEmpty()) {
        bounds.union(box.clone().applyMatrix4(obj.matrixWorld));
      }
    });
    return bounds;
  }

  protected override onUpdate(dt: number): void {
    super.onUpdate(dt);
    
    if (!this.monster) return;

    // Update the monster controller
    this.monster.update(dt);
    
    // Handle animation sequencing
    this.updateAnimationSequence(dt);
  }

  private updateAnimationSequence(dt: number): void {
    if (!this.monster) return;
    
    const currentAnim = this.getCurrentAnimationName();
    if (!currentAnim) return;
    
    this.clipElapsed += dt;
    
    // Check if we should advance to the next animation
    const shouldAdvance = this.shouldAdvanceToNextAnimation(currentAnim);
    
    if (shouldAdvance && !this.isTransitioning) {
      this.advanceToNextAnimation();
    }
    
    // Handle root motion reset for specific animations
    this.handleRootMotionReset();
  }

  private getCurrentAnimationName(): MonsterAnimationName | null {
    return this.monster?.getCurrentAnimation() ?? null;
  }

  private shouldAdvanceToNextAnimation(currentAnim: MonsterAnimationName): boolean {
    const isLooping = isLoopingMonsterAnimation(currentAnim);
    const clipDuration = this.getEffectiveClipDuration(currentAnim);
    
    if (isLooping) {
      // For looping animations, advance after preview duration
      return this.clipElapsed >= clipDuration;
    } else {
      // For non-looping, advance after clip duration
      return this.clipElapsed >= clipDuration;
    }
  }

  private getEffectiveClipDuration(animName: MonsterAnimationName): number {
    // For looping animations, use preview duration
    if (isLoopingMonsterAnimation(animName)) {
      return this.loopingPreviewDurations.get(animName) ?? 4.0;
    }
    // For non-looping, use actual clip duration
    return this.clipDurations.get(animName) ?? 2.0;
  }

  private advanceToNextAnimation(): void {
    this.isTransitioning = true;
    
    this.currentSequenceIndex = (this.currentSequenceIndex + 1) % this.animationSequence.length;
    const nextAnim = this.animationSequence[this.currentSequenceIndex];
    
    console.log(`MonsterShowcase: Transitioning to ${nextAnim}`);
    
    // Play next animation with crossfade
    const loop = isLoopingMonsterAnimation(nextAnim);
    this.monster?.play(nextAnim, loop);
    
    // Reset clip timer
    this.clipElapsed = 0;
    this.isTransitioning = false;
  }

  private handleRootMotionReset(): void {
    if (!this.monster) return;
    
    const currentAnim = this.getCurrentAnimationName();
    if (!currentAnim) return;
    
    // Animations with root motion that need position reset after completion
    const rootMotionAnimations: MonsterAnimationName[] = ["Charge", "Attack", "GrabKill"];
    
    if (rootMotionAnimations.includes(this.getCurrentAnimationName()!)) {
      // Check if the current animation has finished (non-looping)
      const isLooping = isLoopingMonsterAnimation(this.getCurrentAnimationName()!);
      if (!isLooping && this.clipElapsed >= this.getEffectiveClipDuration(this.getCurrentAnimationName()!)) {
        // Reset position, rotation, and scale after root motion animation completes
        const obj3d = this.monster!.getObject3D();
        obj3d.position.copy(this.initialPosition);
        obj3d.rotation.copy(this.initialRotation);
        obj3d.scale.copy(this.initialScale);
      }
    }
  }

  protected override onExit(): void {
    this.loadToken++;
    if (this.monster) {
      this.monster.dispose();
      this.monster = null;
    }
    this.assetLoader?.dispose();
    this.assetLoader = null;
    super.onExit();
  }

  protected override onDispose(): void {
    this.loadToken++;
    if (this.monster) {
      this.monster.dispose();
      this.monster = null;
    }
    this.assetLoader?.dispose();
    this.assetLoader = null;
    super.onDispose();
  }
}
