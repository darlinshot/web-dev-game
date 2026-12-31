// PlayerCharacter is the player-driven specialization of Character: it listens
// to Input and follows a camera. The base Character stays input-agnostic so it
// can also back NPCs and other agents.
import { Character } from "@/game/modules/Character"
import type { Input } from "@/game/core/Input"
import type { PerspectiveCamera } from "@/game/nodes/PerspectiveCamera"

export class PlayerCharacter extends Character {
    // Input handle (usually the owning World's input).
    public input: Input | null = null

    // First-person camera; its yaw steers the move direction.
    public camera: PerspectiveCamera | null = null

    constructor(
        name: string = "PlayerCharacter",
        input: Input | null = null,
        camera: PerspectiveCamera | null = null,
    ) {
        super(name)
        this.input = input
        this.camera = camera
    }

    public override update(dt: number): void {
        // Translate input into the camera-relative move direction (yaw only, so
        // looking up/down never moves the character vertically) before the base
        // update lets the state machine act on it.
        const input = this.input
        if (input) {
            const movement = input.getVector("KeyA", "KeyD", "KeyW", "KeyS")
            const yaw = this.camera?.yaw ?? 0

            // Rotate the input direction by the camera yaw:
            // forward (W) follows the camera facing, right (D) its right side.
            this.moveDirection.x = movement.x * Math.cos(yaw) - movement.y * Math.sin(yaw)
            this.moveDirection.z = -movement.x * Math.sin(yaw) - movement.y * Math.cos(yaw)
        }

        super.update(dt)
    }
}
