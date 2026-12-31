import * as Three from "three"
import { CharacterState } from "@/game/modules/Character/CharacterState"
import type { Character } from "@/game/modules/Character"

// Idle: standing still on the ground.
export class Idle extends CharacterState {
    private readonly zero = new Three.Vector3()

    constructor(character: Character | null = null) {
        super(character, "", false, "Idle", 0)
    }

    override canEnter(): boolean {
        const character = this.character
        if (!character) return false

        // No movement input, and ON_GROUND flag must be true.
        return character.moveDirection.lengthSq() === 0 &&
            character.envStateController.flags.get("ON_GROUND") === true
    }

    // Stop horizontal movement (vertical velocity stays owned by gravity).
    override enter(_dt: number = 0): void {
        const character = this.character
        if (!character) return

        character.move(this.zero)
    }
}
