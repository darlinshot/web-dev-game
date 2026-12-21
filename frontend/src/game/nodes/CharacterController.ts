import RAPIER from "@dimforge/rapier3d-compat"
import * as Three from "three"
import type { Camera } from "../core/Camera.ts"
import type { Input } from "../core/Input.ts"
import { Node3D } from "../core/Node3D.ts"
import { World } from "../core/World.ts"

export type CharacterState = "Idle" | "Walk" | "Fall" | "Land"
export type EnvironmentState = "OnGround" | "InAir"

export interface CharacterOptions {
  input?: Input | null
  headingSource?: () => number
  camera?: Camera<Three.Camera> | null
  eyeHeight?: number
  moveSpeed?: number
  sprintMultiplier?: number
  jumpSpeed?: number
  radius?: number
  height?: number
}

const SPAWN_CLEARANCE = 0.05
const GROUND_PROBE = 0.15
const STATE_PRIORITY: readonly CharacterState[] = ["Fall", "Land", "Walk", "Idle"]

/** A capsule rigid body driven by Rapier, with camera-relative movement. */
export class CharacterController extends Node3D<Three.Group> {
  private readonly input: Input | null
  private readonly eyeHeight: number
  private readonly moveSpeed: number
  private readonly sprintMultiplier: number
  private readonly jumpSpeed: number
  private readonly radius: number
  private readonly height: number
  private readonly capsuleHalfHeight: number
  private readonly capsuleCenterY: number

  public headingSource: () => number
  public camera: Camera<Three.Camera> | null

  private physicsWorld: RAPIER.World | null = null
  private body: RAPIER.RigidBody | null = null
  private collider: RAPIER.Collider | null = null

  private readonly inputVector = new Three.Vector2()
  private readonly velocity: RAPIER.Vector = { x: 0, y: 0, z: 0 }
  private readonly rayOrigin: RAPIER.Vector = { x: 0, y: 0, z: 0 }
  private readonly rayDirection: RAPIER.Vector = { x: 0, y: -1, z: 0 }
  private groundRay: RAPIER.Ray | null = null

  private jumpHeld = false
  private state: CharacterState = "Idle"
  private previousState: CharacterState = "Idle"
  private environmentState: EnvironmentState = "InAir"

  constructor(name: string = "Character", options: CharacterOptions = {}) {
    super(name, new Three.Group())
    this.input = options.input ?? null
    this.headingSource = options.headingSource ?? (() => 0)
    this.camera = options.camera ?? null
    this.eyeHeight = options.eyeHeight ?? 1.6
    this.moveSpeed = options.moveSpeed ?? 4.5
    this.sprintMultiplier = options.sprintMultiplier ?? 1.7
    this.jumpSpeed = options.jumpSpeed ?? 5.5
    this.radius = options.radius ?? 0.35
    this.height = options.height ?? 1.8
    this.capsuleHalfHeight = Math.max(0.01, this.height / 2 - this.radius)
    this.capsuleCenterY = this.height / 2
  }

  get currentState(): CharacterState { return this.state }
  get previous(): CharacterState { return this.previousState }
  get environment(): EnvironmentState { return this.environmentState }
  get grounded(): boolean { return this.environmentState === "OnGround" }
  get inputSource(): Input | null { return this.input }
  get rapierCollider(): RAPIER.Collider | null { return this.collider }
  get colliderHandle(): number | null { return this.collider?.handle ?? null }

  protected override onParentChanged(): void {
    super.onParentChanged()
    this.tryCreateBody()
  }

  protected override onEnter(): void {
    super.onEnter()
    // Parenting can happen before the enclosing subtree enters a World.
    this.tryCreateBody()
  }

  protected override onFixedUpdate(dt: number): void {
    // Last-resort retry for nodes that entered the tree without a World parent.
    this.tryCreateBody()
    super.onFixedUpdate(dt)
  }

  protected override onUpdate(): void {
    const body = this.body
    if (!body) return
    this.readInput()
    this.updateEnvironment(body)
    this.setVelocity(body)
    this.syncTransform(body)
    this.updateState()
    this.followCamera()
  }

  protected override onDestroy(): void {
    this.collider = null
    this.groundRay = null
    if (this.body && this.physicsWorld) this.physicsWorld.removeRigidBody(this.body)
    this.body = null
    this.physicsWorld = null
    super.onDestroy()
  }

  private tryCreateBody(): void {
    if (this.body) return
    const world = this.firstValidParent(World)
    if (world instanceof World) this.createBody(world)
  }

  private createBody(world: World): void {
    const physicsWorld = world.physics.world
    const position = this.object.position
    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(position.x, position.y + this.capsuleCenterY + SPAWN_CLEARANCE, position.z)
      .lockRotations()
      .setLinearDamping(0.1)
      .setCanSleep(false)
      .setCcdEnabled(true)
    this.physicsWorld = physicsWorld
    this.body = physicsWorld.createRigidBody(bodyDesc)
    this.collider = physicsWorld.createCollider(
      RAPIER.ColliderDesc.capsule(this.capsuleHalfHeight, this.radius)
        .setDensity(4)
        .setFriction(0.1),
      this.body,
    )
    this.groundRay = new RAPIER.Ray(this.rayOrigin, this.rayDirection)
  }

  private readInput(): void {
    const input = this.input
    if (!input) {
      this.inputVector.set(0, 0)
      return
    }
    this.inputVector.x = input.getAxis("KeyA", "KeyD")
    this.inputVector.y = input.getAxis("KeyS", "KeyW")
    if (this.inputVector.lengthSq() > 1) this.inputVector.normalize()
  }

  private updateEnvironment(body: RAPIER.RigidBody): void {
    const physicsWorld = this.physicsWorld
    const ray = this.groundRay
    if (!physicsWorld || !ray) return
    const translation = body.translation()
    this.rayOrigin.x = translation.x
    this.rayOrigin.y = translation.y
    this.rayOrigin.z = translation.z
    const hit = physicsWorld.castRay(
      ray,
      this.height / 2 + GROUND_PROBE,
      true,
      undefined,
      undefined,
      this.collider ?? undefined,
      body,
    )
    this.environmentState = hit ? "OnGround" : "InAir"
  }

  private setVelocity(body: RAPIER.RigidBody): void {
    const yaw = this.headingSource()
    const forwardX = -Math.sin(yaw)
    const forwardZ = -Math.cos(yaw)
    const rightX = Math.cos(yaw)
    const rightZ = -Math.sin(yaw)
    const directionX = forwardX * this.inputVector.y + rightX * this.inputVector.x
    const directionZ = forwardZ * this.inputVector.y + rightZ * this.inputVector.x
    const sprinting = (this.input?.isDown("ShiftLeft") ?? false) || (this.input?.isDown("ShiftRight") ?? false)
    const speed = this.moveSpeed * (sprinting ? this.sprintMultiplier : 1)

    const currentVelocity = body.linvel()
    this.velocity.x = directionX * speed
    this.velocity.y = currentVelocity.y
    this.velocity.z = directionZ * speed
    const jump = this.input?.isDown("Space") ?? false
    if (jump && !this.jumpHeld && this.environmentState === "OnGround") {
      this.velocity.y = this.jumpSpeed
      this.environmentState = "InAir"
    } else if (this.environmentState === "OnGround" && this.velocity.y < 0) {
      this.velocity.y = 0
    }
    this.jumpHeld = jump
    body.setLinvel(this.velocity, true)
  }

  private syncTransform(body: RAPIER.RigidBody): void {
    const translation = body.translation()
    this.object.position.set(translation.x, translation.y - this.capsuleCenterY, translation.z)
  }

  private isStateAvailable(state: CharacterState): boolean {
    const moving = this.inputVector.lengthSq() > 0
    switch (state) {
      case "Fall": return this.environmentState === "InAir"
      case "Land": return this.environmentState === "OnGround" && this.previousState === "Fall"
      case "Walk": return this.environmentState === "OnGround" && moving
      case "Idle": return this.environmentState === "OnGround" && !moving
    }
  }

  private determineState(): CharacterState {
    if (this.isStateAvailable(this.state)) return this.state
    for (const state of STATE_PRIORITY) {
      if (state !== this.state && this.isStateAvailable(state)) return state
    }
    return "Idle"
  }

  private updateState(): void {
    const state = this.determineState()
    if (state === this.state) return
    this.previousState = this.state
    this.state = state
  }

  private followCamera(): void {
    if (!this.camera) return
    const position = this.object.position
    this.camera.position.set(position.x, position.y + this.eyeHeight, position.z)
  }
}
