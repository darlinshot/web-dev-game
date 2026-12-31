import { State } from "./State"

export class StateController {
    states: Set<State> = new Set()
    statesMap: Map<string, State> = new Map()

    // Private
    private sortStates(): void {
        this.states = new Set(
            [...this.states].sort((a, b) => b.weight - a.weight),
        )
    }

    // Public
    loadState(state: State): void {
        const existing = this.statesMap.get(state.name)
        if (existing) this.states.delete(existing)

        this.states.add(state)
        this.statesMap.set(state.name, state)
        this.sortStates()
    }

    unloadState(state: State): void {
        const existing = this.statesMap.get(state.name)
        if (existing) this.states.delete(existing)

        this.states.delete(state)
        this.statesMap.delete(state.name)
        this.sortStates()
    }


    getBestState(): State {
        let last: State | undefined
        for (const state of this.states) {
            if (state.canEnter()) return state
            last = state
        }
        if (!last) throw new Error("getBestState: no states loaded")
        return last
    }
}
