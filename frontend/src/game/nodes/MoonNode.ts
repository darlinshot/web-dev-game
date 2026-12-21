import * as THREE from "three";
import { Node3D } from "../core/Node3D.ts";

/**
 * MoonNode - A visible moon in the night sky with atmospheric halo.
 * 
 * The moon is positioned far from the scene origin and scaled to appear
 * naturally in the sky. It uses a custom shader for a subtle moon surface
 * with a soft atmospheric glow/halo.
 */
export class MoonNode extends Node3D {
  private readonly moonMesh: THREE.Mesh;
  private readonly haloMesh: THREE.Mesh;
  private readonly options: Required<MoonNodeOptions>;

  constructor(name: string = "Moon", options: MoonNodeOptions = {}) {
    const group = new THREE.Group();
    super(name, group);
    
    this.options = {
      position: options.position ?? new THREE.Vector3(0, 50, -80),
      size: options.size ?? 8,
      haloSize: options.haloSize ?? 1.4,
      moonColor: options.moonColor ?? 0xf0e8d8,
      haloColor: options.haloColor ?? 0x8a88a8,
    };

    // Create moon mesh with subtle crater-like surface
    this.moonMesh = this._createMoonMesh();
    group.add(this.moonMesh);

    // Create atmospheric halo
    this.haloMesh = this._createHaloMesh();
    group.add(this.haloMesh);

    // Position the moon
    group.position.copy(this.options.position);
  }

  private _createMoonMesh(): THREE.Mesh {
    const geometry = new THREE.SphereGeometry(this.options.size, 32, 32);
    
    // Create a procedural moon texture with subtle crater patterns
    const texture = this._createMoonTexture();
    
    const material = new THREE.MeshStandardMaterial({
      map: texture,
      color: this.options.moonColor,
      roughness: 0.95,
      metalness: 0.0,
      emissive: new THREE.Color(this.options.moonColor).multiplyScalar(0.08),
      emissiveMap: texture,
      emissiveIntensity: 0.15,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.renderOrder = -10; // Render behind scene objects
    
    return mesh;
  }

  private _createHaloMesh(): THREE.Mesh {
    const geometry = new THREE.SphereGeometry(this.options.size * this.options.haloSize, 32, 32);
    
    // Halo texture - soft radial gradient
    const texture = this._createHaloTexture();
    
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      color: this.options.haloColor,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.BackSide, // Render from inside for glow effect
      blending: THREE.AdditiveBlending,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = -11; // Render behind moon
    
    return mesh;
  }

  private _createMoonTexture(): THREE.CanvasTexture {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d")!;
    
    // Base moon color - slightly warm off-white
    const baseColor = new THREE.Color(this.options.moonColor);
    ctx.fillStyle = `rgb(${Math.round(baseColor.r * 255)}, ${Math.round(baseColor.g * 255)}, ${Math.round(baseColor.b * 255)})`;
    ctx.fillRect(0, 0, 512, 512);
    
    // Add subtle crater-like patterns
    const craterColor = baseColor.clone().multiplyScalar(0.85);
    ctx.fillStyle = `rgb(${Math.round(craterColor.r * 255)}, ${Math.round(craterColor.g * 255)}, ${Math.round(craterColor.b * 255)})`;
    
    // Add several crater-like marks
    const craters = [
      { x: 120, y: 180, r: 45 },
      { x: 380, y: 320, r: 30 },
      { x: 260, y: 100, r: 25 },
      { x: 420, y: 150, r: 20 },
      { x: 180, y: 400, r: 35 },
      { x: 340, y: 420, r: 28 },
      { x: 90, y: 340, r: 22 },
      { x: 460, y: 90, r: 18 },
    ];
    
    for (const crater of craters) {
      const grad = ctx.createRadialGradient(crater.x, crater.y, 0, crater.x, crater.y, crater.r);
      grad.addColorStop(0, `rgba(0,0,0,0.12)`);
      grad.addColorStop(0.4, `rgba(0,0,0,0.06)`);
      grad.addColorStop(1, `rgba(0,0,0,0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(crater.x, crater.y, crater.r, 0, Math.PI * 2);
      ctx.fill();
    }
    
    // Add some bright spots (highlands)
    const highlightColor = baseColor.clone().multiplyScalar(1.15);
    ctx.fillStyle = `rgb(${Math.round(highlightColor.r * 255)}, ${Math.round(highlightColor.g * 255)}, ${Math.round(highlightColor.b * 255)})`;
    
    const highlights = [
      { x: 200, y: 280, r: 20 },
      { x: 320, y: 220, r: 15 },
      { x: 400, y: 380, r: 18 },
    ];
    
    for (const hl of highlights) {
      const grad = ctx.createRadialGradient(hl.x, hl.y, 0, hl.x, hl.y, hl.r);
      grad.addColorStop(0, `rgba(255,255,255,0.08)`);
      grad.addColorStop(1, `rgba(255,255,255,0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(hl.x, hl.y, hl.r, 0, Math.PI * 2);
      ctx.fill();
    }
    
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.needsUpdate = true;
    return texture;
  }

  private _createHaloTexture(): THREE.CanvasTexture {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    
    // Soft radial gradient for atmospheric halo
    const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, "rgba(138, 136, 168, 0.35)");
    grad.addColorStop(0.3, "rgba(138, 136, 168, 0.2)");
    grad.addColorStop(0.6, "rgba(138, 136, 168, 0.08)");
    grad.addColorStop(1, "rgba(138, 136, 168, 0)");
    
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.needsUpdate = true;
    return texture;
  }

  protected override onDispose(): void {
    if (this.moonMesh) {
      this.moonMesh.geometry.dispose();
      const moonMat = this.moonMesh.material as THREE.MeshStandardMaterial;
      if (moonMat.map) moonMat.map.dispose();
      if (moonMat.emissiveMap) moonMat.emissiveMap.dispose();
      moonMat.dispose();
    }
    if (this.haloMesh) {
      this.haloMesh.geometry.dispose();
      const haloMat = this.haloMesh.material as THREE.MeshBasicMaterial;
      if (haloMat.map) haloMat.map.dispose();
      haloMat.dispose();
    }
    super.onDispose();
  }
}

export interface MoonNodeOptions {
  /** World position of the moon center. */
  position?: THREE.Vector3;
  /** Radius of the moon mesh. */
  size?: number;
  /** Halo size multiplier (relative to moon size). */
  haloSize?: number;
  /** Moon surface color. */
  moonColor?: THREE.ColorRepresentation;
  /** Halo/glow color. */
  haloColor?: THREE.ColorRepresentation;
}