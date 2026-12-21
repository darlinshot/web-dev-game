import * as Three from "three"
import { Node } from "./Node.ts"
import type { Camera } from "./Camera.ts"
import { Input } from "./Input.ts"
import { Physics } from "./Physics.ts"
import { Signal } from "./Signal.ts"
import { Time } from "./Time.ts"
import { RenderHooks } from "./RenderHooks.ts"
import { ResourceTracker } from "./ResourceTracker.ts"

interface BufferLike {
    clearAll(): void
}

/**
 * The single game runtime owner.
 *
 * World keeps the source engine's fixed-step order (gameplay first, Rapier second)
 * and owns the scene-level services the game needs (renderer, input, resize, time,
 * resource/render diagnostics, groups). There is deliberately no second loop.
 */
export class World extends Node {
    readonly isWorld = true
    readonly scene: Three.Scene
    readonly container: HTMLElement
    readonly renderer: Three.WebGLRenderer

    paused: boolean = false
    fixedDelta: number = 1 / 60
    maxFixedSubstep: number = 5
    maxDelta: number = 0.1
    input: Input | null = null
    readonly physics: Physics

    readonly resized = new Signal<[width: number, height: number]>()
    readonly time: Time
    readonly renderHooks = new RenderHooks()
    readonly resourceTracker = new ResourceTracker()

    mouseSensitivityX: number = 1
    mouseSensitivityY: number = 1
    invertMouseY: boolean = false

    private rafId: number | null = null
    private lastTime: number = 0
    private accumulator: number = 0
    private resizeObserver: ResizeObserver | null = null
    private warnedNoCamera: boolean = false
    private brightnessValue: number = 1

    private readonly groups = new Map<string, Set<Node>>()
    private readonly inputBuffers = new Set<BufferLike>()
    private readonly colliderOwners = new Map<number, Node>()
    private readonly freeQueue: Node[] = []

    private _camera: Camera<Three.Camera> | null = null

    private readonly step = (t: number): void => {
        this.assertNotDestroyed()
        this.rafId = requestAnimationFrame(this.step)

        const rawDelta = (t - this.lastTime) / 1000
        this.lastTime = t
        const dt = Math.min(Math.max(rawDelta, 0), this.maxDelta)

        this.time._beginFrame(dt, this.paused)

        if (!this.paused) {
            this.accumulator += dt
            let steps = 0
            while (this.accumulator >= this.fixedDelta && steps < this.maxFixedSubstep) {
                this.fixedUpdate(this.fixedDelta)
                this.time._recordFixedStep()
                this.accumulator -= this.fixedDelta
                steps += 1
            }
            if (steps >= this.maxFixedSubstep) this.accumulator %= this.fixedDelta
            this.time._setAccumulator(this.accumulator)
            this.update(dt)
        }

        this.render()
        this.flushFreeQueue()
        this.input?.endFrame()
    }

    constructor(name: string, container: HTMLElement) {
        super(name)
        this.setAsTreeRoot()
        this.scene = new Three.Scene()
        this.container = container
        this.renderer = this.createRenderer()
        this.renderer.domElement.style.display = "block"
        this.renderer.domElement.style.width = "100%"
        this.renderer.domElement.style.height = "100%"
        this.container.appendChild(this.renderer.domElement)

        this.input = new Input(container)
        this.physics = new Physics()
        this.time = new Time({
            fixedDelta: this.fixedDelta,
            maxDelta: this.maxDelta,
            maxFixedSubsteps: this.maxFixedSubstep,
        })

        this.handleResize()
        this.resizeObserver = new ResizeObserver(() => this.handleResize())
        this.resizeObserver.observe(container)
    }

    get camera(): Three.Camera | null {
        const cam = this._camera?.camera
        return cam ?? null
    }

    set camera(cam: Camera<Three.Camera>) {
        this._camera = cam
    }

    get activeCamera(): Camera<Three.Camera> | null {
        return this._camera
    }

    set activeCamera(camera: Camera<Three.Camera> | null) {
        this._camera = camera
    }

    get brightness(): number { return this.brightnessValue }

    set brightness(value: number) { this.setBrightness(value) }

    setBrightness(value: number): void {
        this.brightnessValue = Math.min(1.5, Math.max(0.5, value))
        this.renderer.toneMappingExposure = this.brightnessValue
    }

    public start(): void {
        this.assertNotDestroyed()
        if (this.rafId !== null) return
        this.lastTime = performance.now()
        this.accumulator = 0
        this.time._reset()
        this.rafId = requestAnimationFrame(this.step)
    }

    public stop(): void {
        if (this.rafId === null) return
        cancelAnimationFrame(this.rafId)
        this.rafId = null
    }

    public render(): void {
        const camera = this.camera
        if (!camera) {
            if (!this.warnedNoCamera) {
                console.warn(`World: no active camera for "${this.name}", skipping render.`)
                this.warnedNoCamera = true
            }
            return
        }
        this.warnedNoCamera = false
        this.renderHooks._firePreRender(this.renderer, this.scene, camera)
        this.renderer.render(this.scene, camera)
        this.renderHooks._firePostRender(this.renderer, this.scene, camera)
    }

    public override fixedUpdate(dt: number): void {
        super.fixedUpdate(dt)
        this.physics.step(dt)
    }

    public registerInputBuffer(buffer: BufferLike): void {
        this.inputBuffers.add(buffer)
    }

    public unregisterInputBuffer(buffer: BufferLike): void {
        this.inputBuffers.delete(buffer)
    }

    public clearInputBuffers(): void {
        for (const buffer of this.inputBuffers) buffer.clearAll()
    }

    public registerGroup(name: string, node: Node): void {
        let set = this.groups.get(name)
        if (!set) {
            set = new Set<Node>()
            this.groups.set(name, set)
        }
        set.add(node)
    }

    public unregisterGroup(name: string, node: Node): void {
        const set = this.groups.get(name)
        if (!set) return
        set.delete(node)
        if (set.size === 0) this.groups.delete(name)
    }

    public getGroup(name: string): Node[] {
        const set = this.groups.get(name)
        return set ? Array.from(set) : []
    }

    /** Associate a Rapier collider handle with its owning gameplay node. */
    public registerColliderOwner(handle: number, node: Node): void {
        this.colliderOwners.set(handle, node)
    }

    public unregisterColliderOwner(handle: number): void {
        this.colliderOwners.delete(handle)
    }

    public getColliderOwner(handle: number): Node | null {
        return this.colliderOwners.get(handle) ?? null
    }

    /** @internal Deferred destruction, flushed once per rendered frame. */
    public enqueueFree(node: Node): void {
        if (!this.freeQueue.includes(node)) this.freeQueue.push(node)
    }

    private flushFreeQueue(): void {
        if (this.freeQueue.length === 0) return
        const pending = this.freeQueue.splice(0)
        for (const node of pending) {
            node._clearQueuedForFree()
            if (!node.isDestroyed) node.destroy()
        }
    }

    public dispose(): void {
        if (this.isDestroyed) return
        this.stop()
        this.resizeObserver?.disconnect()
        this.resizeObserver = null
        this.clearInputBuffers()
        this.groups.clear()
        this.colliderOwners.clear()
        this.renderHooks.clear()
        this.resourceTracker.clear()
        this.resized.disconnectAll()

        this.destroy()
        this.input?.destroy()
        this.input = null
        this.physics.dispose()

        this.renderer.renderLists.dispose()
        this.renderer.dispose()
        if (this.renderer.domElement.parentElement === this.container) {
            this.container.removeChild(this.renderer.domElement)
        }
    }

    private createRenderer(): Three.WebGLRenderer {
        try {
            return new Three.WebGLRenderer({
                antialias: true,
                failIfMajorPerformanceCaveat: false,
                powerPreference: "high-performance",
            })
        } catch (error) {
            console.error("NIGHT SHIFT: antialias WebGLRenderer failed; retrying without AA.", error)
            return new Three.WebGLRenderer({
                antialias: false,
                failIfMajorPerformanceCaveat: false,
                powerPreference: "high-performance",
            })
        }
    }

    private handleResize(): void {
        const width = Math.max(1, Math.floor(this.container.clientWidth))
        const height = Math.max(1, Math.floor(this.container.clientHeight))
        this.renderer.setSize(width, height, false)
        this.resized.fire(width, height)
    }
}
