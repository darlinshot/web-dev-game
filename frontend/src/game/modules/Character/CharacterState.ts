// CharacterState extends State and holds a reference to the owning Character.
// This allows state logic to access the character's physics, input, etc.
// The Character parameter is optional since some states (e.g. OnGround) may be
// created independently and associated with a Character later.
import { State } from "@/game/modules/StateController/State"
import { Character } from "./Character"

export class CharacterState extends State {
    // The Character instance that owns this state.
    public character: Character | null = null

    // Environment flag key/value pair (e.g. "ON_GROUND"/true).
    public flagKey: string = ""
    public flagValue: boolean = false

    constructor(
        character: Character | null = null,
        flagKey: string = "",
        flagValue: boolean = false,
        name: string = "CharacterState",
        weight: number = 0,
    ) {
        super(name, weight)
        this.character = character
        this.flagKey = flagKey
        this.flagValue = flagValue
    }

    // Override canEnter to check character-specific conditions.
    // Override enter/exit for character-specific setup/teardown.
    // override canEnter(): boolean { return true }
    // override enter(): void { }
    // override exit(): void { }
}
