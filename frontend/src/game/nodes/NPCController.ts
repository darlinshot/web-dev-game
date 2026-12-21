import * as THREE from "three";
import { ModelNode } from "./ModelNode.ts";
import type { GLTFLoadResult } from "../assets/AssetLoader.ts";
import type { ResourceTracker } from "../core/ResourceTracker.ts";

export type NPCAnimationName =
  | "Idle"
  | "Walk"
  | "Run"
  | "Turn"
  | "LookAround"
  | "Talk"
  | "Interact"
  | "Scared"
  | "StrangeIdle"
  | "HeadTilt"
  | "HeadTurn180"
  | "UnnaturalSmile"
  | "HeadTurnSmile"
  | "SuddenTwitch"
  | "FrozenStare";

export interface NPCControllerOptions {
  /** Animation to play on start. Default: "Idle". */
  initialAnimation?: NPCAnimationName;
  /** Whether the initial animation should loop. Default: true for Idle, false for others. */
  loop?: boolean;
  /** Cross-fade duration when switching animations. Default: 0.2s. */
  fadeDuration?: number;
  /** Playback speed multiplier. Default: 1. */
  speed?: number;
}

/**
 * NPCController wraps a ModelNode to provide high-level animation control
 * for NPC characters. It manages animation state, cross-fading, and ensures
 * each NPC instance has independent animation state.
 *
 * Usage:
 *   const npc = new NPCController("Customer1", loadResult);
 *   npc.play("Walk");
 *   npc.update(deltaTime); // call each frame
 */
export class NPCController {
  private readonly modelNode: ModelNode;
  private currentAnimation: NPCAnimationName | null = null;
  private currentAction: THREE.AnimationAction | null = null;
  private readonly fadeDuration: number;
  private speed: number;

  constructor(
    name: string,
    loadResult: GLTFLoadResult,
    options: NPCControllerOptions = {},
  ) {
    this.modelNode = new ModelNode(name, loadResult, {
      autoCreateMixer: true,
      ownsResources: true,
    });

    this.fadeDuration = options.fadeDuration ?? 0.2;
    this.speed = options.speed ?? 1;

    // Play initial animation if specified
    if (options.initialAnimation) {
      this.play(options.initialAnimation, options.loop ?? true);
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

  /** Play an animation by name with cross-fade. */
  play(animationName: NPCAnimationName, loop: boolean = true): THREE.AnimationAction | null {
    const mixer = this.modelNode.getAnimationMixer();
    if (!mixer) {
      console.warn(`NPCController: No AnimationMixer available for ${this.modelNode.name}`);
      return null;
    }

    const clip = this.modelNode.getAnimations().find((c) => c.name === animationName);
    if (!clip) {
      console.warn(`NPCController: Animation "${animationName}" not found. Available: ${this.modelNode.getAnimations().map((c) => c.name).join(", ")}`);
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
  getCurrentAnimation(): NPCAnimationName | null {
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
 * Factory function to create an NPCController from a URL.
 * Handles loading and cleanup automatically.
 */
export async function createNPCController(
  name: string,
  url: string,
  assetLoader: {
    load(url: string): Promise<GLTFLoadResult>;
    resourceTracker?: ResourceTracker | null;
  },
  options: NPCControllerOptions = {},
): Promise<NPCController> {
  const loadResult = await assetLoader.load(url);
  return new NPCController(name, loadResult, options);
}