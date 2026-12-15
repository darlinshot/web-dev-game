import * as THREE from "three";
import { Node } from "./Node";
import { Input } from "./Input";
import { Signal } from "./Signal";
import { Time } from "./Time";
import { RenderHooks } from "./RenderHooks";
import { ResourceTracker } from "./ResourceTracker";
import type { CameraNode } from "../nodes/CameraNode";

export interface SceneTreeOptions {
  /** Fixed timestep in seconds. Default: 1/60. */
  fixedDelta?: number;
  /** Max fixed substeps per frame to avoid spiral-of-death. Default: 5. */
  maxFixedSubsteps?: number;
  /** Max frame delta in seconds. Default: 0.1. */
  maxDelta?: number;
  /** Enable Three.js resource allocation tracking (dev only). */
  trackResources?: boolean;
  /** Options for resource tracker when enabled. */
  resourceTrackerOptions?: {
    /** Capture allocation stack traces (slower, more detailed). */
    captureStacks?: boolean;
    /** Maximum number of tracked resources (oldest removed). */
    maxEntries?: number;
  };
  /** Mouse horizontal sensitivity multiplier (default: 1). */
  mouseSensitivityX?: number;
  /** Mouse vertical sensitivity multiplier (default: 1). */
  mouseSensitivityY?: number;
  /** Invert vertical mouse look (default: false). */
  invertMouseY?: boolean;
}

/**
 * Owns the Three.js renderer/scene, the node root, the frame loop, and
 * shared services (input, groups). This is the single runtime owner; no
 * globals are required.
 */
export class SceneTree {
  readonly scene: THREE.Scene;
  readonly renderer: THREE.WebGLRenderer;
  readonly root: Node;
  readonly input: Input;
  /** Emitted after the renderer/camera are resized. */
  readonly resized = new Signal<[number, number]>();

  /** When true, updates are skipped but rendering continues. */
  paused = false;

  private _activeCamera: CameraNode | null = null;
  private readonly container: HTMLElement;
  private readonly options: Required<SceneTreeOptions>;
  private readonly groups = new Map<string, Set<Node>>();
  private readonly freeQueue: Node[] = [];

  /** Centralized time service. */
  readonly time: Time;

  /** Render lifecycle hooks (pre-render / post-render). */
  readonly renderHooks: RenderHooks;

  /** Optional resource tracker for development leak detection. */
  readonly resourceTracker: ResourceTracker | null = null;

  /** DEBUG: Collision world reference for diagnostics (set by level). */
  collisionWorld: import("../collision/CollisionWorld").CollisionWorld | null = null;

  /** Registered input buffers for lifecycle management (pause/resume/dispose). */
  private readonly inputBuffers: Set<{ clearAll(): void }> = new Set();

  private rafId: number | null = null;
  private lastTime = 0;
  private disposed = false;
  private warnedNoCamera = false;
  private resizeObserver: ResizeObserver | null = null;

  private readonly loop = (timeMs: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const dt = Math.min((timeMs - this.lastTime) / 1000, this.options.maxDelta);
    this.lastTime = timeMs;

    // Notify Time service of frame start
    this.time._beginFrame(dt, this.paused);

    if (!this.paused) {
      this.time._setAccumulator(this.time.accumulator + dt);
      let steps = 0;
      while (
        this.time.accumulator >= this.options.fixedDelta &&
        steps < this.options.maxFixedSubsteps
      ) {
        this.root._fixedUpdate(this.options.fixedDelta);
        this.time._setAccumulator(this.time.accumulator - this.options.fixedDelta);
        this.time._recordFixedStep();
        steps += 1;
      }
      // Prevent unbounded accumulator growth when paused by load or debugger.
      if (steps === this.options.maxFixedSubsteps) {
        this.time._setAccumulator(0);
      }

      this.root._update(dt);
      this._flushFreeQueue();
    }

    this._render();
    this.input.endFrame();
  };

  constructor(container: HTMLElement, options: SceneTreeOptions = {}) {
    this.container = container;
    this.options = {
      fixedDelta: options.fixedDelta ?? 1 / 60,
      maxFixedSubsteps: options.maxFixedSubsteps ?? 5,
      maxDelta: options.maxDelta ?? 0.1,
      trackResources: options.trackResources ?? false,
      resourceTrackerOptions: options.resourceTrackerOptions ?? {},
      mouseSensitivityX: options.mouseSensitivityX ?? 1,
      mouseSensitivityY: options.mouseSensitivityY ?? 1,
      invertMouseY: options.invertMouseY ?? false,
    };

    this.time = new Time({
      fixedDelta: this.options.fixedDelta,
      maxDelta: this.options.maxDelta,
      maxFixedSubsteps: this.options.maxFixedSubsteps,
    });

    this.renderHooks = new RenderHooks();

    // Optional resource tracker for development leak detection
    if (options.trackResources) {
      this.resourceTracker = new ResourceTracker(options.resourceTrackerOptions);
      this.resourceTracker.setEnabled(true);
    }

    this.scene = new THREE.Scene();

    let renderer: THREE.WebGLRenderer;
    try {
      console.log("NIGHT SHIFT: Creating WebGLRenderer with antialias...");
      renderer = new THREE.WebGLRenderer({ 
        antialias: true,
        failIfMajorPerformanceCaveat: false,
        powerPreference: "high-performance"
      });
      console.log("NIGHT SHIFT: WebGLRenderer created successfully");
    } catch (e) {
      console.error("NIGHT SHIFT: Failed to create WebGLRenderer (antialias):", e);
      // Fallback: try without antialias
      try {
        console.log("NIGHT SHIFT: Trying fallback WebGLRenderer without antialias...");
        renderer = new THREE.WebGLRenderer({ 
          antialias: false,
          failIfMajorPerformanceCaveat: false,
          powerPreference: "high-performance"
        });
        console.log("NIGHT SHIFT: Fallback WebGLRenderer created successfully");
      } catch (e2) {
        console.error("NIGHT SHIFT: Failed to create WebGLRenderer (fallback):", e2);
        throw e2;
      }
    }
    this.renderer = renderer;
    console.log("NIGHT SHIFT: WebGLRenderer assigned to SceneTree");
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    // PCFSoftShadowMap was removed in recent Three.js releases.
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.container.appendChild(this.renderer.domElement);

    this.input = new Input(this.renderer.domElement);

    this.root = new Node("root");
    // The root is conceptually inside this tree so children added to it enter immediately.
    this.root.tree = this;

    this._handleResize();
    this.resizeObserver = new ResizeObserver(() => this._handleResize());
    this.resizeObserver.observe(this.container);
  }

  /** The camera used for rendering. Setting it marks which CameraNode is current. */
  get activeCamera(): CameraNode | null {
    return this._activeCamera;
  }

  set activeCamera(camera: CameraNode | null) {
    this._activeCamera = camera;
  }

  /** Mouse horizontal sensitivity multiplier (default: 1). */
  get mouseSensitivityX(): number {
    return this.options.mouseSensitivityX;
  }

  /** Mouse vertical sensitivity multiplier (default: 1). */
  get mouseSensitivityY(): number {
    return this.options.mouseSensitivityY;
  }

  /** Whether vertical mouse look is inverted (default: false). */
  get invertMouseY(): boolean {
    return this.options.invertMouseY;
  }

  /** Start the render/update loop. Idempotent. */
  start(): void {
    if (this.disposed || this.rafId !== null) return;
    this.lastTime = performance.now();
    this.time._reset();
    this.rafId = requestAnimationFrame(this.loop);
  }

  /** Stop the render/update loop. Idempotent. */
  stop(): void {
    if (this.rafId === null) return;
    cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }

  /** Register an input buffer for lifecycle management. */
  registerInputBuffer(buffer: { clearAll(): void }): void {
    this.inputBuffers.add(buffer);
  }

  /** Unregister an input buffer. */
  unregisterInputBuffer(buffer: { clearAll(): void }): void {
    this.inputBuffers.delete(buffer);
  }

  /** Clear all registered input buffers. Called on pause/resume/dispose. */
  clearInputBuffers(): void {
    for (const buffer of this.inputBuffers) {
      buffer.clearAll();
    }
  }

  /**
   * Return nodes currently in the named group.
   * Returns a copy so callers can mutate safely.
   */
  getGroup(name: string): Node[] {
    const set = this.groups.get(name);
    return set ? Array.from(set) : [];
  }

  /** @internal Register a node in a group (called by Node). */
  _registerGroup(name: string, node: Node): void {
    let set = this.groups.get(name);
    if (!set) {
      set = new Set<Node>();
      this.groups.set(name, set);
    }
    set.add(node);
  }

  /** @internal Unregister a node from a group (called by Node). */
  _unregisterGroup(name: string, node: Node): void {
    const set = this.groups.get(name);
    if (!set) return;
    set.delete(node);
    if (set.size === 0) this.groups.delete(name);
  }

  /** @internal Queue a node for destruction at the end of the frame. */
  _enqueueFree(node: Node): void {
    this.freeQueue.push(node);
  }

  private _flushFreeQueue(): void {
    if (this.freeQueue.length === 0) return;
    // Drain in order; nodes destroyed earlier may have already destroyed later ones.
    const queue = this.freeQueue.splice(0, this.freeQueue.length);
    for (const node of queue) {
      if (!node.isDestroyed) {
        node._clearQueuedForFree();
        node.destroy();
      } else {
        node._clearQueuedForFree();
      }
    }
  }

  private _render(): void {
    const camNode = this._activeCamera;
    if (!camNode) {
      if (!this.warnedNoCamera) {
        console.warn("SceneTree: no active camera, skipping render.");
        this.warnedNoCamera = true;
      }
      return;
    }
    this.warnedNoCamera = false;

    this.renderHooks._firePreRender(this.renderer, this.scene, camNode.camera);
    this.renderer.render(this.scene, camNode.camera);
    this.renderHooks._firePostRender(this.renderer, this.scene, camNode.camera);
  }

  private _handleResize(): void {
    const width = Math.max(1, Math.floor(this.container.clientWidth));
    const height = Math.max(1, Math.floor(this.container.clientHeight));
    this.renderer.setSize(width, height, false);
    // Camera aspect is updated by CameraNode via the resized signal.
    this.resized.fire(width, height);
  }

  /**
   * Stop the loop, destroy the tree, and release all owned resources.
   * Idempotent and safe to call during React StrictMode double-mount cleanup.
   */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();

    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    // Destroy children (and any queued nodes) before tearing down renderer/input.
    const children = this.root.getChildren();
    for (const child of children) {
      if (!child.isDestroyed) child.destroy();
    }
    this._flushFreeQueue();

    this.groups.clear();
    this.activeCamera = null;
    this.input.dispose();
    this.resized.disconnectAll();
    this.renderHooks.clear();
    this.resourceTracker?.clear();

    this.renderer.renderLists.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    // Three.js r182+ deprecates forceContextLoss(); renderer.dispose() is sufficient.
  }
}
