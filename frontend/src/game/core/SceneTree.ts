import { Node } from "./Node"
import type { Camera } from "./Camera"
import { Input } from "./Input"
import * as Three from "three"

// Do not implement any kind of Options class
// Keep every option editable by an outer
// class as a public property.

export class SceneTree extends Node {
    readonly scene: Three.Scene
    readonly container: HTMLElement
    readonly renderer: Three.WebGLRenderer

    public paused: boolean = false
    public fixedDelta: number = 1/60
    public maxFixedSubstep = 5
    public input: Input | null = null

    private rafId: number | null = null
    private lastTime: number = 0
    private accumulator = 0

    private _camera: Camera<Three.Camera> | null = null

    private readonly loop = (t: number): void => {
        this.assertNotDestroyed()
        this.rafId = requestAnimationFrame(this.loop)

        const dt = (t - this.lastTime) / 1000
        this.lastTime = t

        if (this.paused === true) return

        this.accumulator += dt
        let steps: number = 0

        while (this.accumulator >= this.fixedDelta && steps < this.maxFixedSubstep) {
            this.fixedUpdate(this.fixedDelta)
            this.accumulator -= this.fixedDelta
            steps += 1
        }

        if (steps >= this.maxFixedSubstep) {
            this.accumulator %= this.fixedDelta
        }

        this.update(dt)
        this.render()

    };

    constructor(name: string, container: HTMLElement) {
        super(name)
        this.scene = new Three.Scene()
        this.container = container
        this.renderer = new Three.WebGLRenderer()
        this.input = new Input(container)
    }

    get camera(): Three.Camera | null {
        const cam = this._camera?.camera
        if (!cam) return null
        return cam
    }

    set camera(cam: Camera<Three.Camera>) {
        this._camera = cam
    }

    public start(): void {
        this.assertNotDestroyed()
        if (this.rafId !== null) return

        this.lastTime = performance.now()
        this.accumulator = 0
        this.rafId = requestAnimationFrame(this.loop)
    }

    public stop(): void {
        if (this.rafId === null) return
        cancelAnimationFrame(this.rafId)
        this.rafId = null
    }

    public render(): void {
        if (this.camera === null) {
            console.error(`Error: No camera assigned for SceneTree: "${this.name}"`)
            return
        }

        this.renderer.render(this.scene, this.camera)
    }

    // update() and fixedUpdate() already implemented in class Node
}