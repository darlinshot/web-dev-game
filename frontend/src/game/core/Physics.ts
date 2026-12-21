import RAPIER from "@dimforge/rapier3d-compat"
import { BasePart } from "./BasePart.ts"

let initPromise: Promise<void> | null = null

/** Initialize Rapier once per page, even when sessions overlap (e.g. StrictMode). */
export function init(): Promise<void> {
    if (!initPromise) {
        initPromise = RAPIER.init().catch((error: unknown) => {
            initPromise = null
            throw error
        })
    }
    return initPromise
}

export class Physics {
    readonly world: RAPIER.World
    private readonly parts = new Set<BasePart>()

    constructor() {
        this.world = new RAPIER.World({ x: 0.0, y: -9.81, z: 0.0 })
    }

    get gravity(): RAPIER.Vector {
        return this.world.gravity
    }

    set gravity(value: RAPIER.Vector) {
        this.world.gravity = value
    }

    public add(part: BasePart): void {
        this.parts.add(part)
    }

    public remove(part: BasePart): void {
        this.parts.delete(part)
    }

    step(dt: number): void {
        this.world.timestep = dt
        for (const part of this.parts) part.syncTransformToBody()
        this.world.step()
        for (const part of this.parts) part.syncBodyToTransform()
    }

    /** Free the Rapier world. Must run after all parts have been destroyed. */
    dispose(): void {
        this.parts.clear()
        this.world.free()
    }
}
