import { Signal } from "./Signal"
import type { Node } from "./Node"

export class Maid {
    private target: Node | null

    constructor(target: Node) {
        this.target = target
    }

    sweep(): void {
        const target = this.target
        if (!target) return

        // Detach from parent
        // set parent already handles target._parent.removeChild()
        target.parent = null

        // Destroy children first (snapshot to avoid mutation during iteration)
        target.clearAllChildren()

        // Loop through every variable 
        // if class is Signal then run its disconnectAll() function.
        for (const [key, value] of Object.entries(target)) {
            if (key === "name" || key === "destroyed" || key === "maid") continue

            if (value instanceof Signal) {
                value.disconnectAll()
            }

        }

        // Maid destroys itself
        this.target = null
    }
}
