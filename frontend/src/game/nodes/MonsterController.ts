import * as THREE from "three";
import { ModelNode } from "./ModelNode.ts";
import type { GLTFLoadResult } from "../assets/AssetLoader.ts";
import type { ResourceTracker } from "../core/ResourceTracker.ts";

export type MonsterAnimationName =
  // Idle / Horror
  | "Idle"
  | "HeavyBreathing"
  | "HeadTilt"
  | "SuddenTwitch"
  | "UnnaturalPose"
  | "FrozenStare"
  // Movement
  | "Walk"
  | "Stalk"
  | "Run"
  | "Charge"
  | "Turn"
  // Hunting / Search
  | "LookAround"
  | "Listen"
  | "Search"
  | "Investigate"
  // Attack / Reaction
  | "Attack"
  | "GrabKill";

/** Clips designed to loop. Other clips are one-shot and end in a stable pose. */
export const MONSTER_LOOPING_ANIMATIONS: ReadonlySet<MonsterAnimationName> = new Set<MonsterAnimationName>([
  "Idle",
  "HeavyBreathing",
  "FrozenStare",
  "Walk",
  "Stalk",
  "Run",
  "LookAround",
  "Search",
]);

export function isLoopingMonsterAnimation(name: MonsterAnimationName): boolean {
  return MONSTER_LOOPING_ANIMATIONS.has(name);
}

export interface MonsterControllerOptions {
  /** Animation to play on start. Default: "Idle". */
  initialAnimation?: MonsterAnimationName;
  /** Whether the initial animation should loop. Default: true for Idle, false for others. */
  loop?: boolean;
  /** Cross-fade duration when switching animations. Default: 0.2s. */
  fadeDuration?: number;
  /** Playback speed multiplier. Default: 1. */
  speed?: number;
}

/**
 * MonsterController wraps a ModelNode to provide high-level animation control
 * for monster characters. It manages animation state, cross-fading, and ensures
 * each monster instance has independent animation state.
 *
 * Unlike NPCController, this is designed for non-humanoid horror creatures
 * with specific horror-themed animation sets.
 *
 * Usage:
 *   const monster = new MonsterController("Monster1", loadResult);
 *   monster.play("Stalk");
 *   monster.update(deltaTime); // call each frame
 */
export class MonsterController {
  private readonly modelNode: ModelNode;
  private currentAnimation: MonsterAnimationName | null = null;
  private currentAction: THREE.AnimationAction | null = null;
  private readonly fadeDuration: number;
  private speed: number;

  constructor(
    name: string,
    loadResult: GLTFLoadResult,
    options: MonsterControllerOptions = {},
  ) {
    this.modelNode = new ModelNode(name, loadResult, {
      autoCreateMixer: true,
      ownsResources: true,
    });

    this.fadeDuration = options.fadeDuration ?? 0.2;
    this.speed = options.speed ?? 1;

    // Play initial animation if specified
    if (options.initialAnimation) {
      this.play(
        options.initialAnimation,
        options.loop ?? isLoopingMonsterAnimation(options.initialAnimation),
      );
    }
  }

  /** Get the underlying ModelNode for scene graph integration. */
  getModelNode(): ModelNode {
    return this.modelNode;
  }

  /** Get the ModelNode's Object3D for positioning. */
  getObject3D(): THREE.Object3D {
    return this.modelNode.object3d;
  }

  /** Get the AnimationMixer for advanced control. */
  getMixer(): THREE.AnimationMixer | null {
    return this.modelNode.getAnimationMixer();
  }

  /** Play an animation by name with cross-fade. Defaults loop by clip policy. */
  play(animationName: MonsterAnimationName, loop: boolean = isLoopingMonsterAnimation(animationName)): THREE.AnimationAction | null {
    const mixer = this.modelNode.getAnimationMixer();
    if (!mixer) {
      console.warn(`MonsterController: No AnimationMixer available for ${this.modelNode.name}`);
      return null;
    }

    const clip = this.modelNode.getAnimations().find((c) => c.name === animationName);
    if (!clip) {
      console.warn(`MonsterController: Animation "${animationName}" not found. Available: ${this.modelNode.getAnimations().map((c) => c.name).join(", ")}`);
      return null;
    }

    const newAction = mixer.clipAction(clip);
    newAction.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    newAction.clampWhenFinished = !loop;
    newAction.reset();

    if (this.currentAction && this.currentAction !== newAction) {
      // Cross-fade from current to new
      this.currentAction.fadeOut(this.fadeDuration);
      newAction.fadeIn(this.fadeDuration);
    } else if (this.fadeDuration > 0) {
      newAction.fadeIn(this.fadeDuration);
    }

    newAction.play();
    this.currentAction = newAction;
    this.currentAnimation = animationName;

    return newAction;
  }

  /** Stop the current animation with optional fade-out. */
  stop(fadeOutDuration?: number): void {
    if (this.currentAction) {
      const duration = fadeOutDuration ?? this.fadeDuration;
      this.currentAction.fadeOut(duration);
      this.currentAction = null;
      this.currentAnimation = null;
    }
  }

  /** Pause the current animation. */
  pause(): void {
    const mixer = this.modelNode.getAnimationMixer();
    if (mixer) {
      mixer.timeScale = 0;
    }
  }

  /** Resume a paused animation. */
  resume(): void {
    const mixer = this.modelNode.getAnimationMixer();
    if (mixer) {
      mixer.timeScale = this.speed;
    }
  }

  /** Set global playback speed. */
  setSpeed(speed: number): void {
    this.speed = speed;
    const mixer = this.modelNode.getAnimationMixer();
    if (mixer) {
      mixer.timeScale = speed;
    }
  }

  /** Get current playback speed. */
  getSpeed(): number {
    return this.speed;
  }

  /** Get the currently playing animation name. */
  getCurrentAnimation(): MonsterAnimationName | null {
    return this.currentAnimation;
  }

  /** Check if an animation is currently playing. */
  isPlaying(): boolean {
    return this.currentAction !== null && this.currentAction.isRunning();
  }

  /** Update the animation mixer. Call once per frame with delta time. */
  update(delta: number): void {
    this.modelNode.updateAnimation(delta);
  }

  /** Clean up resources. */
  dispose(): void {
    this.stop(0);
    this.modelNode.destroy();
  }

  /** Get list of available animation names. */
  getAvailableAnimations(): string[] {
    return this.modelNode.getAnimations().map((c) => c.name);
  }
}

/**
 * Factory function to create a MonsterController from a URL.
 * Handles loading and cleanup automatically.
 */
export async function createMonsterController(
  name: string,
  url: string,
  assetLoader: {
    load(url: string): Promise<GLTFLoadResult>;
    resourceTracker?: ResourceTracker | null;
  },
  options: MonsterControllerOptions = {},
): Promise<MonsterController> {
  const loadResult = await assetLoader.load(url);
  return new MonsterController(name, loadResult, options);
}