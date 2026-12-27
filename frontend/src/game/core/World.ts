import * as Three from "three"
import { Node } from "./Node"
import type { Camera } from "./Camera"
import { Input } from "./Input"
import { Physics } from "./Physics"
import { EffectComposer } from "three/examples/jsm/Addons.js"

// Do not implement any kind of Options class
// Keep every option editable by an outer
// class as a public property.

export class World extends Node {
    readonly scene: Three.Scene
    readonly container: HTMLElement
    readonly renderer: Three.WebGLRenderer
    public composer: EffectComposer | null = null

    public paused: boolean = false
    public fixedDelta: number = 1/60
    public maxFixedSubstep = 5
    public input: Input | null = null
    public readonly physics: Physics

    private rafId: number | null = null
    private lastTime: number = 0
    private accumulator = 0

    private _camera: Camera<Three.Camera> | null = null

    private readonly step = (t: number): void => {
        this.assertNotDestroyed()
        this.rafId = requestAnimationFrame(this.step)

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
        this.physics = new Physics()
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
        this.rafId = requestAnimationFrame(this.step)
    }

    public stop(): void {
        if (this.rafId === null) return
        cancelAnimationFrame(this.rafId)
        this.rafId = null
    }

    public render(): void {
        if (this.camera === null) {
            console.error(`Error: No camera assigned for World: "${this.name}"`)
            return
        }

        if (this.composer) {
            this.composer.render()
        } else {
            this.renderer.render(this.scene, this.camera)
        }
    }

    public override fixedUpdate(dt: number): void {
        super.onFixedUpdate(dt) // all gameplay first

        this.physics.step(dt) // then push → step → pull
    }
}
