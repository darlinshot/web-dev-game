import * as THREE from "three";
import { Node3D } from "../core/Node3D";
import type { Connection } from "../core/Signal";

const MAX_PITCH = 1.55;

function clampPitch(value: number): number {
  return Math.min(MAX_PITCH, Math.max(-MAX_PITCH, value));
}

export interface CameraNodeOptions {
  fov?: number;
  near?: number;
  far?: number;
}

/**
 * A Node3D wrapping a PerspectiveCamera.
 *
 * It automatically tracks container resizes via the SceneTree and can make
 * itself the active render camera.
 */
export class CameraNode extends Node3D {
  readonly camera: THREE.PerspectiveCamera;
  private resizeConnection: Connection<[number, number]> | null = null;
  private yaw = 0;
  private pitch = 0;
  private readonly onResized = (width: number, height: number): void => {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  };

  constructor(name: string = "Camera", options: CameraNodeOptions = {}) {
    const camera = new THREE.PerspectiveCamera(
      options.fov ?? 60,
      1,
      options.near ?? 0.1,
      options.far ?? 1000,
    );
    super(name, camera);
    this.camera = camera;
    this.camera.rotation.order = "YXZ";
  }

  /** Make this camera the one the SceneTree renders with. */
  makeCurrent(): void {
    if (!this.tree) return;
    this.tree.activeCamera = this;
  }

  /**
   * Current view yaw in radians (rotation around Y). Read-only so movement
   * systems can align with the camera without controlling it.
   */
  get heading(): number {
    return this.yaw;
  }

  protected override onUpdate(_dt: number): void {
    const input = this.tree?.input;
    const tree = this.tree;
    if (!input || !input.pointerLocked || !tree) return;
    const delta = input.mouseDelta;
    if (delta.x === 0 && delta.y === 0) return;
    const sensitivityX = tree.mouseSensitivityX * 0.002;
    const sensitivityY = tree.mouseSensitivityY * 0.002;
    this.yaw -= delta.x * sensitivityX;
    const pitchDelta = delta.y * sensitivityY;
    this.pitch = clampPitch(this.pitch - (tree.invertMouseY ? -pitchDelta : pitchDelta));
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  protected override onEnter(): void {
    super.onEnter();
    if (!this.tree) return;
    this.resizeConnection?.disconnect();
    this.resizeConnection = this.tree.resized.connect(this.onResized);
    // If nothing else claimed the camera, this node becomes current.
    if (!this.tree.activeCamera) {
      this.makeCurrent();
    }
    // Sync aspect immediately in case we missed a resize event.
    const size = this.tree.renderer.getSize(new THREE.Vector2());
    if (size.y > 0) this.onResized(size.x, size.y);
  }

  protected override onExit(): void {
    this.resizeConnection?.disconnect();
    this.resizeConnection = null;
    if (this.tree) {
      if (this.tree.activeCamera === this) {
        this.tree.activeCamera = null;
      }
    }
    super.onExit();
  }
}
