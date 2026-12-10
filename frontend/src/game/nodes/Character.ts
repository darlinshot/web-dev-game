import * as THREE from "three";
import { Node3D } from "../core/Node3D";
import { MeshNode } from "./MeshNode";

export interface CharacterOptions {
  speed?: number;
  color?: THREE.ColorRepresentation;
}

/**
 * Simple controllable character.
 *
 * Moves on the XZ plane using WASD/arrow keys and rotates to face movement
 * direction. No physics/collision is included; onFixedUpdate is where a
 * physics step or character controller would integrate later.
 */
export class Character extends Node3D {
  speed: number;
  color: THREE.ColorRepresentation;
  private visual: Node3D | null = null;

  constructor(name: string = "Character", options: CharacterOptions = {}) {
    super(name);
    this.speed = options.speed ?? 4;
    this.color = options.color ?? 0x4cc9f0;
  }

  /** Build the visual representation once the node is fully in the tree. */
  protected override onReady(): void {
    // CapsuleGeometry exists in modern three; fall back to cylinder+sphere for safety.
    const capsuleCtor = (THREE as unknown as Record<string, unknown>).CapsuleGeometry as
      | (new (radius?: number, length?: number, capSegments?: number, radialSegments?: number) => THREE.BufferGeometry)
      | undefined;

    if (capsuleCtor) {
      const body = new MeshNode("Body", new capsuleCtor(0.4, 0.8, 4, 12), new THREE.MeshStandardMaterial({ color: this.color }), {
        castShadow: true,
        receiveShadow: true,
        ownsResources: true,
      });
      body.position.y = 0.8;
      this.addChild(body);
      this.visual = body;
    } else {
      const group = new Node3D("Body");
      const cyl = new MeshNode(
        "Cylinder",
        new THREE.CylinderGeometry(0.4, 0.4, 0.8, 16),
        new THREE.MeshStandardMaterial({ color: this.color }),
        { castShadow: true, receiveShadow: true, ownsResources: true },
      );
      cyl.position.y = 0.8;
      const top = MeshNode.sphere(0.4, this.color, { castShadow: true, receiveShadow: true });
      top.position.y = 1.2;
      const bottom = MeshNode.sphere(0.4, this.color, { castShadow: true, receiveShadow: true });
      bottom.position.y = 0.4;
      group.addChild(cyl);
      group.addChild(top);
      group.addChild(bottom);
      this.addChild(group);
      this.visual = group;
    }

    // Simple "face" indicator so facing direction is visible.
    const nose = MeshNode.box([0.15, 0.15, 0.4], 0xffffff, { castShadow: true });
    nose.position.set(0, 1.0, 0.45);
    this.addChild(nose);
  }

  protected override onUpdate(dt: number): void {
    const input = this.tree?.input;
    if (!input) return;

    // XZ plane: A/D or Left/Right = X, W/S or Up/Down = Z (forward is -Z).
    const x =
      input.getAxis("KeyA", "KeyD") + input.getAxis("ArrowLeft", "ArrowRight");
    const z =
      input.getAxis("KeyW", "KeyS") + input.getAxis("ArrowUp", "ArrowDown");

    const move = new THREE.Vector3(x, 0, -z);
    if (move.lengthSq() > 1) move.normalize();

    if (move.lengthSq() > 0) {
      move.multiplyScalar(this.speed * dt);
      this.position.add(move);

      // Face movement direction. Add a small offset to avoid zero-length lookAt.
      const lookTarget = this.position.clone().add(new THREE.Vector3(move.x, 0, move.z));
      this.lookAt(lookTarget);
    }

    // Physics/collision integration point:
    // A fixed-step character controller (e.g. rapier/cannon) would apply
    // forces/velocity in onFixedUpdate() and sync the visual transform here.
    void this.visual;
  }
}
