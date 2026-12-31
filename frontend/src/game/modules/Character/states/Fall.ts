import * as Three from "three"
import { CharacterState } from "@/game/modules/Character/CharacterState"
import type { Character } from "@/game/modules/Character"

// Fall: airborne (ON_GROUND is false). Gravity is handled natively by the
// dynamic body; this state only steers horizontally with reduced air control.
export class Fall extends CharacterState {
    private readonly movement = new Three.Vector3()
    private readonly velocity = { x: 0, y: 0, z: 0 }

    constructor(character: Character | null = null) {
        super(character, "", false, "Fall", 40)
    }

    override canEnter(): boolean {
        const character = this.character
        if (!character) return false

        // While grounded, reset the vertical move direction.
        if (character.envStateController.flags.get("ON_GROUND") === true) {
            character.moveDirection.y = 0
            return false
        }

        return true
    }

    // Steer horizontally at walkSpeed * airControl; gravity owns the fall.
    override enter(_dt: number = 0): void {
        const character = this.character
        if (!character) return

        const speed = character.walkSpeed * character.airControl
        this.movement.set(
            character.moveDirection.x * speed,
            0,
            character.moveDirection.z * speed,
        )
        character.move(this.movement)

        // Record the current fall speed in moveDirection.y for observers.
        const body = character.body
        if (body) {
            body.linvel(this.velocity)
            character.moveDirection.y = this.velocity.y
        }
    }
}
