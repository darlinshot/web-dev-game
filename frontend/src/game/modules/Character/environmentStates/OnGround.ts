import RAPIER from "@dimforge/rapier3d-compat"
import { CharacterState } from "@/game/modules/Character/CharacterState"
import type { Character } from "@/game/modules/Character"

export class OnGround extends CharacterState {
    private readonly ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 })

    constructor(character: Character | null = null) {
        super(character, "ON_GROUND", true, "OnGround")
    }

    override enter(_dt: number = 0): boolean {
        const character = this.character
        const physicsWorld = character?.physicsWorld
        const body = character?.body
        if (!character || !physicsWorld || !body) {
            this.flagValue = false
            return false
        }

        // Raycast from the capsule center (body translation) downwards.
        const translation = body.translation()
        this.ray.origin.x = translation.x
        this.ray.origin.y = translation.y
        this.ray.origin.z = translation.z

        const hit = physicsWorld.castRay(
            this.ray,
            character.groundRayDistance,
            true,
            undefined,
            undefined,
            character.collider ?? undefined,
            character.body ?? undefined,
        )

        this.flagValue = hit !== null
        return this.flagValue
    }
}
