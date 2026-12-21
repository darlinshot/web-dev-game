import { Signal } from "./Signal.ts"
import type { Node } from "./Node.ts"

export class Maid {
    private target: Node | null

    constructor(target: Node) {
        this.target = target
    }

    sweep(): void {
        const target = this.target
        if (!target) return

        target.parent = null
        target.clearAllChildren()

        for (const [key, value] of Object.entries(target)) {
            if (key === "name" || key === "destroyed" || key === "maid") continue
            if (value instanceof Signal) value.disconnectAll()
        }

        this.target = null
    }
}
