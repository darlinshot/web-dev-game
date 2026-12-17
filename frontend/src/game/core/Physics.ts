import RAPIER from "@dimforge/rapier3d-compat";
import { BasePart } from "./BasePart";

export async function init() {
    await RAPIER.init()
}

export class Physics {
    readonly world: RAPIER.World
    private readonly parts = new Set<BasePart>()

    constructor() {
        this.world = new RAPIER.World({ x: 0.0, y: 9.81, z: 0.0 })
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

        for (const part of this.parts) {
            console.log(`Syncing transform to body: "${part}".`)
        }
        this.world.step()
        for (const part of this.parts) {
            console.log(`Syncing body to transform: "${part}".`)
        }
    }

}