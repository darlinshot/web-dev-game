import assert from "node:assert/strict"
import test from "node:test"
import { existsSync, statSync } from "node:fs"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import * as NodeModule from "node:module"
import type { CharacterController } from "../src/game/modules/CharacterController.ts"
import type { State } from "../src/game/modules/State.ts"
import type { StatesController } from "../src/game/modules/StatesController/StatesController.ts"

type ResolveResult = { url: string, shortCircuit?: boolean }
type NextResolve = (specifier: string, context: unknown) => ResolveResult
type ResolveHook = (specifier: string, context: { parentURL?: string }, nextResolve: NextResolve) => ResolveResult
type RegisterHooksFn = (hooks: { resolve: ResolveHook }) => void

// Allow running with plain `node --test tests/*.test.ts` (type stripping) while
// resolving the project's `@/` alias and extensionless relative imports. Bun
// resolves both natively and does not need the hook.
const registerHooksFn = (NodeModule as unknown as Record<string, unknown>)["registerHooks"]
if (!("bun" in process.versions) && typeof registerHooksFn === "function") {
    const srcRoot = path.resolve(process.cwd(), "src")

    const resolveFile = (candidate: string): string | null => {
        for (const file of [candidate, `${candidate}.ts`, path.join(candidate, "index.ts")]) {
            if (existsSync(file) && statSync(file).isFile()) return file
        }
        return null
    }

    const register = registerHooksFn as RegisterHooksFn
    register({
        resolve(specifier, context, nextResolve) {
            // World -> three/examples/jsm/Addons.js -> TTFLoader imports opentype
            // from a CDN URL. TTFLoader is unused here, so stub CDN URLs in Node.
            if (specifier.startsWith("https:")) {
                return { url: "data:text/javascript,export default {}", shortCircuit: true }
            }
            if (specifier.startsWith("@/")) {
                const file = resolveFile(path.join(srcRoot, specifier.slice(2)))
                if (file) return nextResolve(pathToFileURL(file).href, context)
            } else if (
                (specifier.startsWith("./") || specifier.startsWith("../")) &&
                context.parentURL?.startsWith("file://")
            ) {
                const base = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier)
                const file = resolveFile(base)
                if (file) return nextResolve(pathToFileURL(file).href, context)
            }
            return nextResolve(specifier, context)
        },
    })
}

const { State: BaseState } = await import("../src/game/modules/State.ts")
const { StatesController: StatesControllerClass } = await import(
    "../src/game/modules/StatesController/StatesController.ts"
)
const { CharacterController: CharacterControllerClass } = await import(
    "../src/game/modules/CharacterController.ts"
)
const { PerspectiveCamera } = await import("../src/game/nodes/PerspectiveCamera.ts")
const { Node } = await import("../src/game/core/Node.ts")
const { default: RAPIER } = await import("@dimforge/rapier3d-compat")
const Three = await import("three")

interface TestContext {
    grounded: boolean
    moving: boolean
}

class ProbeState extends BaseState<TestContext> {
    public allowEnter: boolean = true
    public enters: number = 0
    public exits: number = 0
    public updates: number = 0
    public fixedUpdates: number = 0
    public onEnterCallback: (() => void) | null = null

    constructor(name: string, priority: number = 0) {
        super(name, priority)
    }

    public override canEnter(): boolean {
        return this.allowEnter
    }

    public override enterState(): void {
        this.enters += 1
        this.onEnterCallback?.()
    }

    public override exitState(): void {
        this.exits += 1
    }

    public override update(_dt: number): void {
        this.updates += 1
        void this.context.grounded
    }

    public override fixedUpdate(_dt: number): void {
        this.fixedUpdates += 1
    }
}

function makeStatesController() {
    const context: TestContext = { grounded: true, moving: false }
    const states = new StatesControllerClass<TestContext>("TestStates")
    states.context = context
    return { states, context }
}

test("StatesController registers, retrieves, and removes states without options objects", () => {
    const { states } = makeStatesController()
    assert.equal(states.size, 0)
    assert.equal(states.current, null)

    const idle = states.add(new ProbeState("Idle", 0))
    const walk = states.add(new ProbeState("Walk", 10))

    assert.equal(states.size, 2)
    assert.equal(states.has("Idle"), true)
    assert.equal(states.get("Walk"), walk)
    assert.equal(states.get("Missing"), null)
    assert.deepEqual(states.getStates(), [idle, walk])
    assert.equal(idle.controller, states)

    assert.throws(() => states.add(new ProbeState("Idle")), /already registered/)
    assert.throws(() => states.add(new ProbeState("")), /empty name/)

    assert.equal(states.remove(walk), true)
    assert.equal(states.remove(walk), false)
    assert.equal(walk.controller, null)
    assert.equal(states.size, 1)

    assert.equal(states.remove("Idle"), true)
    assert.equal(idle.controller, null)
    assert.equal(states.size, 0)
})

test("transitionTo respects canEnter, tracks previous, fires stateChanged, and supports force", () => {
    const { states } = makeStatesController()
    const idle = states.add(new ProbeState("Idle", 0))
    const run = states.add(new ProbeState("Run", 20))
    run.allowEnter = false

    const events: Array<[string | undefined, string | undefined]> = []
    const connection = states.stateChanged.connect((current, previous) => {
        events.push([current?.name, previous?.name])
    })

    assert.equal(states.transitionTo("Missing"), false)
    assert.equal(states.transitionTo("Run"), false)
    assert.equal(states.current, null)
    assert.equal(run.enters, 0)

    assert.equal(states.transitionTo("Idle"), true)
    assert.equal(states.current, idle)
    assert.equal(states.previous, null)
    assert.equal(idle.enters, 1)
    assert.equal(idle.exits, 0)

    assert.equal(states.transitionTo("Run", true), true)
    assert.equal(states.current, run)
    assert.equal(states.previous, idle)
    assert.equal(idle.exits, 1)
    assert.equal(run.enters, 1)

    // Same-state transition is a no-op.
    assert.equal(states.transitionTo("Run"), true)
    assert.equal(run.enters, 1)
    assert.equal(events.length, 2)

    connection.disconnect()
    states.transitionTo("Idle")
    assert.equal(events.length, 2)
    assert.equal(states.current?.name, "Idle")
    assert.equal(run.exits, 1)

    // Removing active state exits it and clears current/previous.
    const beforeExits = states.get("Idle")?.exits ?? 0
    states.remove("Idle")
    assert.equal(states.current, null)
    assert.equal(states.previous, null)
    assert.equal(idle.exits, beforeExits + 1)
})

test("StatesController priority selection and tie-breaking avoid flapping", () => {
    const { states, context } = makeStatesController()
    const idle = states.add(new ProbeState("Idle", 0))
    const walk = states.add(new ProbeState("Walk", 10))
    const run = states.add(new ProbeState("Run", 10)) // ties with Walk on purpose
    const fall = states.add(new ProbeState("Fall", 40))
    walk.allowEnter = false
    run.allowEnter = false
    fall.allowEnter = false

    states.update(0.016)
    assert.equal(states.current, idle)

    context.moving = true
    walk.allowEnter = context.moving
    run.allowEnter = true
    states.update(0.016)
    assert.equal(states.current?.name, "Walk") // first registered wins among non-current ties

    // Walk stays active on a tie even if another equal-priority state was added first.
    states.transitionTo("Run", true)
    states.update(0.016)
    assert.equal(states.current, run, "current state wins equal-priority ties")

    fall.allowEnter = true
    states.update(0.016)
    assert.equal(states.current, fall, "strictly higher priority preempts current")

    // Turning off automatic mode leaves current untouched while still ticking it.
    states.automatic = false
    fall.allowEnter = false
    states.update(0.016)
    assert.equal(states.current, fall)
    assert.ok(fall.updates > 0)

    states.evaluate()
    assert.notEqual(states.current, fall)

    states.fixedUpdate(0.016)
    const active = states.current as ProbeState
    assert.equal(active.fixedUpdates, 1)
})

test("StatesController re-entrant transitions and parent Node lifecycle behave safely", () => {
    const root = new Node("Root")
    const { states } = makeStatesController()
    states.parent = root

    const idle = states.add(new ProbeState("Idle", 0))
    const a = states.add(new ProbeState("A", 0))
    const b = states.add(new ProbeState("B", 0))

    a.onEnterCallback = () => {
        assert.equal(states.transitionTo("B"), true, "nested transition is queued cleanly")
    }

    states.transitionTo("A")
    assert.equal(states.current, b, "queued transition ran after A finished entering")
    assert.equal(a.enters, 1)
    assert.equal(a.exits, 1)
    assert.equal(b.enters, 1)

    root.update(0.016)
    assert.equal(b.updates, 1, "parent Node.update ticks child StatesController")

    root.destroy()
    assert.equal(states.current, null)
    assert.equal(b.exits, 1)
    assert.equal(b.controller, null)
    assert.equal(idle.controller, null)
})

test("State context getter requires an attached controller with a context", () => {
    class NeedsContext extends BaseState<{ value: number }> {
        readValue(): number {
            return this.context.value
        }
    }

    const state = new NeedsContext("Needs")
    assert.throws(() => state.readValue(), /has no context/)

    const states = new StatesControllerClass<{ value: number }>("Numbers")
    states.add(state)
    assert.throws(() => state.readValue(), /has no context/)

    states.context = { value: 42 }
    assert.equal(state.readValue(), 42)
})

test("Default states are exported from StatesController/States as Idle, Walk, Run, Fall, Land", async () => {
    const { Idle } = await import("../src/game/modules/StatesController/States/Idle.ts")
    const { Walk } = await import("../src/game/modules/StatesController/States/Walk.ts")
    const { Run } = await import("../src/game/modules/StatesController/States/Run.ts")
    const { Fall } = await import("../src/game/modules/StatesController/States/Fall.ts")
    const { Land } = await import("../src/game/modules/StatesController/States/Land.ts")
    const barrel = await import("../src/game/modules/StatesController/index.ts")

    assert.equal(barrel.Idle, Idle)
    assert.equal(barrel.Walk, Walk)
    assert.equal(barrel.Run, Run)
    assert.equal(barrel.Fall, Fall)
    assert.equal(barrel.Land, Land)

    const character: CharacterController = new CharacterControllerClass("Player")
    assert.ok(character.states.get("Idle") instanceof Idle)
    assert.ok(character.states.get("Walk") instanceof Walk)
    assert.ok(character.states.get("Run") instanceof Run)
    assert.ok(character.states.get("Fall") instanceof Fall)
    assert.ok(character.states.get("Land") instanceof Land)
    character.destroy()

    const customNameFall = new Fall("Plummet")
    assert.equal(customNameFall.name, "Plummet")
    assert.equal(customNameFall.priority, 40)
})

async function createPhysicsFloor() {
    await RAPIER.init()
    const rapierWorld = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
    rapierWorld.createCollider(RAPIER.ColliderDesc.cuboid(50, 0.5, 50).setTranslation(0, -0.5, 0))
    return rapierWorld
}

function stepCharacter(
    character: CharacterController,
    rapierWorld: InstanceType<typeof RAPIER.World>,
    steps: number,
    dt: number = 1 / 60,
): void {
    for (let i = 0; i < steps; i += 1) {
        rapierWorld.timestep = dt
        rapierWorld.step()
        character.update(dt)
    }
}

test("CharacterController runs Idle -> Walk -> Run -> Idle with Rapier and moves the Three model", async () => {
    const rapierWorld = await createPhysicsFloor()
    const character: CharacterController = new CharacterControllerClass("Player")

    assert.equal(character.currentState, null, "states start unentered until first tick")
    assert.equal(character.states.size, 5)
    for (const name of ["Idle", "Walk", "Run", "Fall", "Land"]) {
        assert.equal(character.states.has(name), true, `default state ${name} is registered`)
    }

    character.physicsWorld = rapierWorld
    character.position.set(0, 0, 0)

    stepCharacter(character, rapierWorld, 20)
    assert.equal(character.grounded, true)
    assert.equal(character.environment, "OnGround")
    assert.equal(character.currentState?.name, "Idle")
    assert.ok(Math.abs(character.position.y) < 0.05, `feet rest near floor, got y=${character.position.y}`)

    // Walk forward (heading yaw = 0 -> -Z).
    character.inputVector.set(0, 1)
    stepCharacter(character, rapierWorld, 20)
    assert.equal(character.currentState?.name, "Walk")
    assert.ok(character.position.z < -1, `walked toward -Z, z=${character.position.z}`)
    assert.ok(character.horizontalSpeed > 4 && character.horizontalSpeed < 4.6)

    // Sprint transitions to Run (priority 20 over Walk 10) and moves faster.
    character.sprintHeld = true
    stepCharacter(character, rapierWorld, 20)
    assert.equal(character.currentState?.name, "Run")
    assert.ok(character.horizontalSpeed > 7, `run speed expected, got ${character.horizontalSpeed}`)

    // Releasing sprint drops back to Walk, then releasing input returns to Idle.
    character.sprintHeld = false
    stepCharacter(character, rapierWorld, 2)
    assert.equal(character.currentState?.name, "Walk")

    character.inputVector.set(0, 0)
    stepCharacter(character, rapierWorld, 5)
    assert.equal(character.currentState?.name, "Idle")
    assert.ok(character.horizontalSpeed < 0.1)

    // Heading yaw rotates movement direction relative to camera/character facing.
    character.headingSource = () => Math.PI / 2
    const xBefore = character.position.x
    character.inputVector.set(0, 1)
    stepCharacter(character, rapierWorld, 20)
    assert.ok(character.position.x < xBefore - 1, `yaw=PI/2 moved toward -X, dx=${character.position.x - xBefore}`)

    const beforeDestroyCount = countBodies(rapierWorld)
    character.destroy()
    assert.equal(countBodies(rapierWorld), beforeDestroyCount - 1, "Rapier body removed on destroy")
    assert.equal(character.rigidBody, null)
    character.destroy() // idempotent
    character.update(1 / 60) // safe no-op after destroy
    rapierWorld.free()
})

function countBodies(rapierWorld: InstanceType<typeof RAPIER.World>): number {
    let count = 0
    rapierWorld.forEachRigidBody(() => {
        count += 1
    })
    return count
}

test("CharacterController jump produces Fall -> Land -> Idle and follows camera", async () => {
    const rapierWorld = await createPhysicsFloor()
    const character: CharacterController = new CharacterControllerClass("Player")
    const camera = new PerspectiveCamera("PlayerCamera")
    camera.yaw = 0

    character.physicsWorld = rapierWorld
    character.camera = camera
    character.position.set(0, 0, 3)

    stepCharacter(character, rapierWorld, 20)
    assert.equal(character.currentState?.name, "Idle")
    assert.equal(camera.position.y, character.position.y + character.eyeHeight)
    assert.equal(camera.position.z, character.position.z)

    const visited: string[] = []
    character.states.stateChanged.connect((current) => {
        if (current) visited.push(current.name)
    })

    // Press and hold Space: only one rising edge, no bunny-hop on landing.
    character.jumpHeld = true
    character.update(1 / 60)

    assert.equal(character.grounded, false, "jump grace makes character airborne immediately")
    stepCharacter(character, rapierWorld, 8)
    assert.equal(character.currentState?.name, "Fall")
    assert.ok(character.position.y > 0.2, `jumped off the ground, y=${character.position.y}`)

    // Keep holding jump the entire way down.
    stepCharacter(character, rapierWorld, 120)

    assert.equal(character.grounded, true)
    assert.equal(character.currentState?.name, "Idle")
    assert.deepEqual(visited, ["Fall", "Land", "Idle"], "exactly one jump: Fall -> Land -> Idle")

    character.jumpHeld = false
    character.teleport(new Three.Vector3(4, 0, -2))
    stepCharacter(character, rapierWorld, 5)
    assert.ok(Math.abs(character.position.x - 4) < 0.05)
    assert.ok(Math.abs(character.position.z - -2) < 0.05)
    assert.equal(camera.position.x, character.position.x)

    character.destroy()
    camera.destroy()
    rapierWorld.free()
})

test("CharacterController jump buffer expires instead of firing seconds after a mid-air press", async () => {
    const rapierWorld = await createPhysicsFloor()
    const character: CharacterController = new CharacterControllerClass("Player")
    character.physicsWorld = rapierWorld
    character.position.set(0, 0, 0)

    stepCharacter(character, rapierWorld, 20)
    assert.equal(character.currentState?.name, "Idle")

    // Jump normally, then queue another jump high in mid-air well before landing.
    character.requestJump()
    stepCharacter(character, rapierWorld, 10)
    assert.equal(character.currentState?.name, "Fall")
    character.requestJump()

    const visited: string[] = []
    character.states.stateChanged.connect((current) => {
        if (current) visited.push(current.name)
    })

    stepCharacter(character, rapierWorld, 120)
    assert.equal(character.grounded, true)
    assert.equal(character.currentState?.name, "Idle")
    assert.ok(!visited.includes("Fall"), `expired mid-air jump did not trigger a second jump: ${visited.join(" -> ")}`)

    character.destroy()
    rapierWorld.free()
})

test("CharacterController falls off a ledge into Fall and supports custom states", async () => {
    await RAPIER.init()
    const rapierWorld = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
    // Narrow platform centered at origin, edges at x = ±1.
    rapierWorld.createCollider(RAPIER.ColliderDesc.cuboid(1, 0.5, 5).setTranslation(0, -0.5, 0))

    const character: CharacterController = new CharacterControllerClass("Player")
    character.physicsWorld = rapierWorld
    character.position.set(0, 0, 0)

    class HideState extends BaseState<CharacterController> {
        public hiding: boolean = false

        constructor() {
            super("Hide", 50)
        }
        public override canEnter(): boolean {
            return this.hiding && this.context.grounded
        }
        public override update(_dt: number): void {
            this.context.stopHorizontalMovement()
        }
    }

    const hide = character.states.add(new HideState())

    stepCharacter(character, rapierWorld, 15)
    assert.equal(character.currentState?.name, "Idle")

    // Enabling the custom state makes its higher priority preempt locomotion.
    hide.hiding = true
    stepCharacter(character, rapierWorld, 2)
    assert.equal(character.currentState?.name, "Hide", "higher-priority Hide state overrides Walk/Idle")

    character.inputVector.set(1, 0)
    stepCharacter(character, rapierWorld, 5)
    assert.equal(character.currentState?.name, "Hide")
    assert.ok(character.horizontalSpeed < 0.1, "Hide state stops horizontal movement")

    hide.hiding = false
    character.states.remove("Hide")
    assert.equal(character.states.has("Hide"), false)

    // Walk off the ledge (+X): ground ray eventually misses -> Fall state.
    character.inputVector.set(1, 0)
    stepCharacter(character, rapierWorld, 60)
    assert.equal(character.grounded, false)
    assert.equal(character.currentState?.name, "Fall")

    character.destroy()
    rapierWorld.free()
})
