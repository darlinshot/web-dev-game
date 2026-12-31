// World must be evaluated before Node3D to avoid the Physics -> BasePart -> Node3D -> World cycle.
import { World } from "@/game/core/World"
import { Node3D } from "@/game/core/Node3D"
import RAPIER from "@dimforge/rapier3d-compat"
import * as Three from "three"
import { CharacterStateController } from "./CharacterStateController"
import { Idle } from "./states/Idle"
import { Walk } from "./states/Walk"
import { Fall } from "./states/Fall"
import { OnGround } from "./environmentStates/OnGround"

// Spawn clearance for the capsule rigid body (mirrors OldCharacterController).
const SPAWN_CLEARANCE = 0.05

export class Character extends Node3D<Three.Group> {
    public physicsWorld: RAPIER.World | null = null
    public body: RAPIER.RigidBody | null = null
    public collider: RAPIER.Collider | null = null

    public moveDirection: Three.Vector3 = new Three.Vector3()

    // Physics shape config (editable before the character is parented to a World).
    // object.position is the FEET position; the capsule center sits above it.
    public capsuleHalfHeight: number = 0.55
    public capsuleRadius: number = 0.35
    public groundProbe: number = 0.15

    // Horizontal move speed (units per second).
    public walkSpeed: number = 4.5

    // Fraction of walkSpeed applied to horizontal steering while airborne.
    public airControl: number = 0.6

    // Distance from the capsule center to the feet.
    get capsuleCenterY(): number {
        return this.capsuleHalfHeight + this.capsuleRadius
    }

    // Total downward ray distance for ground checks (from the capsule center).
    get groundRayDistance(): number {
        return this.capsuleCenterY + this.groundProbe
    }

    public stateController: CharacterStateController = new CharacterStateController(this)
    public envStateController: CharacterStateController = new CharacterStateController(this)

    // Scratch velocity so move() allocates nothing on the hot path.
    private readonly velocity: RAPIER.Vector = { x: 0, y: 0, z: 0 }

    constructor(name: string = "Character") {
        super(name, new Three.Group())

        // Default states.
        this.stateController.loadState(new Idle(this))
        this.stateController.loadState(new Walk(this))
        this.stateController.loadState(new Fall(this))
        this.envStateController.loadState(new OnGround(this))
    }

    // Set the horizontal linear velocity from the given movement vector,
    // preserving the vertical velocity (owned by gravity). A zero vector
    // stops horizontal movement. No-op until physics handles exist.
    public move(movement: Three.Vector3): void {
        const body = this.body
        if (!body) return

        body.linvel(this.velocity)
        this.velocity.x = movement.x
        this.velocity.z = movement.z
        body.setLinvel(this.velocity, true)
    }

    public override update(dt: number): void {
        super.update(dt)

        // Environment states first: refresh environment flags (e.g. ON_GROUND).
        for (const envState of this.envStateController.states) {
            envState.enter(dt)
        }
        this.envStateController.syncFlags()

        // Then let the best locomotion state act on the refreshed environment.
        // Subclasses (e.g. PlayerCharacter) refresh moveDirection before this.
        const bestState = this.stateController.getBestState()
        bestState.enter(dt)
        console.log(bestState.name)

        // Follow the physics body: the object position is the feet position.
        const body = this.body
        if (body) {
            const translation = body.translation()
            this.object.position.set(
                translation.x,
                translation.y - this.capsuleCenterY,
                translation.z,
            )
        }
    }

    protected override onParentChanged(): void {
        super.onParentChanged()
        if (this.body) return

        const world = this.firstValidParent(World)
        if (world instanceof World) this.createPhysics(world.physics.world)
    }

    protected override onDestroy(): void {
        if (this.physicsWorld && this.body) {
            this.physicsWorld.removeRigidBody(this.body)
        }

        this.collider = null
        this.body = null
        this.physicsWorld = null
        super.onDestroy()
    }

    private createPhysics(physicsWorld: RAPIER.World): void {
        this.physicsWorld = physicsWorld

        const position = this.object.position
        this.body = physicsWorld.createRigidBody(
            RAPIER.RigidBodyDesc.dynamic()
                .setTranslation(
                    position.x,
                    position.y + this.capsuleCenterY + SPAWN_CLEARANCE,
                    position.z,
                )
                .lockRotations()
                .setLinearDamping(0.1)
                .setCanSleep(false)
                .setCcdEnabled(true),
        )
        this.collider = physicsWorld.createCollider(
            RAPIER.ColliderDesc.capsule(this.capsuleHalfHeight, this.capsuleRadius)
                .setDensity(4)
                .setFriction(0.1),
            this.body,
        )
    }
}
