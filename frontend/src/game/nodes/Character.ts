import * as THREE from "three";
import { Node3D } from "../core/Node3D";
import { MeshNode } from "./MeshNode";
import { PlayerInput } from "../input/PlayerInput";
import type { CollisionWorld } from "../collision/CollisionWorld";
import type { InteractionSystem } from "./InteractionSystem";

export interface CharacterOptions {
  speed?: number;
  sprintMultiplier?: number;
  color?: THREE.ColorRepresentation;
  /** Collision radius on the XZ plane. */
  radius?: number;
}

/**
 * Simple first-person-capable character.
 *
 * Movement integrates on the fixed timestep so gameplay stays deterministic,
 * reads intents through {@link PlayerInput}, and resolves static obstacles
 * through an optional {@link CollisionWorld}. With a `headingSource`, movement
 * is relative to the view and the body faces the view; otherwise movement is
 * world-relative and the body faces the movement direction.
 */
export class Character extends Node3D {
  speed: number;
  sprintMultiplier: number;
  color: THREE.ColorRepresentation;
  radius: number;
  /** Optional static collision world (set by the level after construction). */
  collision: CollisionWorld | null = null;
  /**
   * Optional view yaw provider (radians). When set, movement is relative to
   * the view and the body faces the view instead of the movement direction.
   */
  headingSource: (() => number) | null = null;
  /** Interaction system reference (set by level after construction). */
  interactionSystem: InteractionSystem | null = null;

  private visual: Node3D | null = null;
  private playerInput: PlayerInput | null = null;
  private readonly moveInput = new THREE.Vector2();
  private readonly moveDelta = new THREE.Vector3();
  private readonly lookTarget = new THREE.Vector3();

  constructor(name: string = "Character", options: CharacterOptions = {}) {
    super(name);
    this.speed = options.speed ?? 4;
    this.sprintMultiplier = options.sprintMultiplier ?? 1.6;
    this.color = options.color ?? 0x4cc9f0;
    this.radius = options.radius ?? 0.35;
  }

  /** Intent layer for gameplay systems (interact/hide/cancel land here later). */
  get intents(): PlayerInput | null {
    return this.playerInput;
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

    // The raw Input service exists once the node is in the tree.
    if (this.tree) {
      this.playerInput = new PlayerInput(this.tree.input);
    }
  }

  protected override onFixedUpdate(dt: number): void {
    const input = this.playerInput;
    if (!input) return;

    input.readMove(this.moveInput);

    // Handle interact intent (edge-triggered: wasPressed, not isActive)
    if (this.intents?.wasPressed("interact")) {
      this.interactionSystem?.tryInteract();
    }

    // The body follows the view even while standing still.
    const heading = this.headingSource ? this.headingSource() : undefined;
    if (heading !== undefined) {
      this.rotation.y = heading;
    }

    if (this.moveInput.x === 0 && this.moveInput.y === 0) return;

    const sprinting = input.isActive("sprint");
    const speed = sprinting ? this.speed * this.sprintMultiplier : this.speed;

    // Movement is view-relative when a heading source exists (first person),
    // otherwise world-relative with forward along -Z.
    if (heading === undefined) {
      this.moveDelta.set(this.moveInput.x, 0, -this.moveInput.y);
    } else {
      const sin = Math.sin(heading);
      const cos = Math.cos(heading);
      this.moveDelta.set(
        this.moveInput.x * cos - this.moveInput.y * sin,
        0,
        -(this.moveInput.x * sin + this.moveInput.y * cos),
      );
    }
    this.moveDelta.multiplyScalar(speed * dt);

    if (this.collision) {
      this.collision.resolve(this.position, this.radius, this.moveDelta);
    } else {
      this.position.add(this.moveDelta);
    }

    if (heading === undefined) {
      // Face the intended movement direction so the visual reads correctly.
      this.lookTarget.copy(this.position).add(this.moveDelta);
      this.lookAt(this.lookTarget);
    }

    void this.visual;
  }
}
