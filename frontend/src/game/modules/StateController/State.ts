export abstract class State {
    name: string
    weight: number

    canEnter(): boolean {
       return true
    }

    enter(_dt: number = 0): void {}
    exit(): void {}

    constructor(name: string = "State", weight: number = 0) {
        this.name = name
        this.weight = weight
    }

}