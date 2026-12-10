import * as THREE from "three";
import { Node } from "../core/Node";

export interface SkyboxColorOptions {
  kind: "color";
  color: THREE.ColorRepresentation;
}

export interface SkyboxGradientOptions {
  kind: "gradient";
  top: THREE.ColorRepresentation;
  bottom: THREE.ColorRepresentation;
  /** Texture height in pixels; higher is smoother. Default 256. */
  size?: number;
}

export interface SkyboxCubeOptions {
  kind: "cubemap";
  texture: THREE.CubeTexture;
}

export type SkyboxOptions =
  | SkyboxColorOptions
  | SkyboxGradientOptions
  | SkyboxCubeOptions;

/**
 * Non-spatial scene background controller.
 *
 * Extends Node (not Node3D) because a skybox is a scene-level concern, not
 * a transform in the world. It restores the previous background on exit and
 * disposes textures it created.
 */
export class Skybox extends Node {
  private readonly options: SkyboxOptions;
  private ownedTexture: THREE.Texture | null = null;
  private previousBackground: THREE.Color | THREE.Texture | null = null;

  constructor(name: string = "Skybox", options: SkyboxOptions) {
    super(name);
    this.options = options;
  }

  protected override onEnter(): void {
    if (!this.tree) return;
    this.previousBackground = this.tree.scene.background;

    if (this.options.kind === "color") {
      this.tree.scene.background = new THREE.Color(this.options.color);
      return;
    }

    if (this.options.kind === "gradient") {
      this.ownedTexture = this._createGradientTexture(
        this.options.top,
        this.options.bottom,
        this.options.size ?? 256,
      );
      this.tree.scene.background = this.ownedTexture;
      return;
    }

    // Cubemap: caller owns the texture.
    this.tree.scene.background = this.options.texture;
  }

  protected override onExit(): void {
    if (this.tree) {
      this.tree.scene.background = this.previousBackground;
    }
    this._disposeOwnedTexture();
    this.previousBackground = null;
  }

  protected override onDispose(): void {
    this._disposeOwnedTexture();
  }

  private _createGradientTexture(
    top: THREE.ColorRepresentation,
    bottom: THREE.ColorRepresentation,
    size: number,
  ): THREE.CanvasTexture {
    // A small canvas texture avoids adding a shader/material dependency for a
    // simple vertical gradient background.
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      // Fallback: solid top color if canvas context is unavailable.
      const fallback = new THREE.DataTexture(
        new Uint8Array([
          ...new THREE.Color(top).multiplyScalar(255).toArray().map((v) => Math.round(v)),
          255,
        ]),
        1,
        1,
      );
      fallback.needsUpdate = true;
      return fallback as unknown as THREE.CanvasTexture;
    }

    const gradient = ctx.createLinearGradient(0, 0, 0, size);
    gradient.addColorStop(0, new THREE.Color(top).getStyle());
    gradient.addColorStop(1, new THREE.Color(bottom).getStyle());
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1, size);

    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }

  private _disposeOwnedTexture(): void {
    if (this.ownedTexture) {
      this.ownedTexture.dispose();
      this.ownedTexture = null;
    }
  }
}
