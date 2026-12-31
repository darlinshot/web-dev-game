import * as Three from "three"
import { CharacterState } from "@/game/modules/Character/CharacterState"
import type { Character } from "@/game/modules/Character"

// Walk: the character has movement input and moves at normal speed.
export class Walk extends CharacterState {
    private readonly movement = new Three.Vector3()

    constructor(character: Character | null = null) {
        super(character, "", false, "Walk", 10)
    }

    override canEnter(): boolean {
        const character = this.character
        if (!character) return false

        // Must have movement input, and ON_GROUND flag must be true.
        return character.moveDirection.lengthSq() > 0 &&
            character.envStateController.flags.get("ON_GROUND") === true
    }

    // Move the character: horizontal velocity = direction * walkSpeed.
    // Gravity (vertical velocity) is left untouched.
    override enter(_dt: number = 0): void {
        const character = this.character
        if (!character) return

        this.movement.copy(character.moveDirection).multiplyScalar(character.walkSpeed)
        character.move(this.movement)
    }
}
