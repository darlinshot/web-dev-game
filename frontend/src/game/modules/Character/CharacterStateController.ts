// CharacterStateController extends StateController and holds a reference to the owning Character.
// This allows state logic to access the character's physics, input, etc.
import { StateController } from "@/game/modules/StateController"
import { State } from "@/game/modules/StateController/State"
import { CharacterState } from "./CharacterState"
import type { Character } from "./Character"

export class CharacterStateController extends StateController {
    // The Character instance that owns this state controller.
    public character: Character | null = null

    // Collected environment flag key/value pairs.
    public flags: Map<string, boolean> = new Map()

    constructor(character: Character) {
        super()
        this.character = character
    }

    // Override loadState to also add the state's flagKey/flagValue to the controller's flags map.
    override loadState(state: State): void {
        super.loadState(state)
        if (state instanceof CharacterState && this.character) {
            const cs: CharacterState = state
            this.flags.set(cs.flagKey, cs.flagValue)
        }
    }

    // Override unloadState to also remove the state's flagKey from the controller's flags map.
    override unloadState(state: State): void {
        super.unloadState(state)
        if (state instanceof CharacterState && this.character) {
            const cs: CharacterState = state
            this.flags.delete(cs.flagKey)
        }
    }

    // Refresh the flags map from the live flagValue of every loaded CharacterState.
    // Call after running enter() on the states so flags stay current.
    public syncFlags(): void {
        for (const state of this.states) {
            if (state instanceof CharacterState && state.flagKey !== "") {
                this.flags.set(state.flagKey, state.flagValue)
            }
        }
    }

    // Optional: override getBestState to consider character-specific conditions.
    // override getBestState(): State {
    //     // Example: check character.grounded before returning a state
    //     // return super.getBestState()
    //     return super.getBestState()
    // }
}
