import { Signal } from "./Signal.ts"
import * as Three from "three"

/** Event-driven input service owned by a World. */
export class Input {
    private readonly target: HTMLElement
    private keysDown: Set<string> = new Set<string>()
    private keysPressed: Set<string> = new Set<string>()
    private keysReleased: Set<string> = new Set<string>()
    private mousesDown: Set<number> = new Set<number>()
    private destroyed: boolean = false

    public keyDown: Signal<[key: string]> = new Signal<[key: string]>()
    public keyUp: Signal<[key: string]> = new Signal<[key: string]>()
    public mouseDown: Signal<[mouse: number]> = new Signal<[mouse: number]>()
    public mouseUp: Signal<[mouse: number]> = new Signal<[mouse: number]>()
    public mouseMove: Signal<[delta: Three.Vector2]> = new Signal<[delta: Three.Vector2]>()
    public blur: Signal<[]> = new Signal<[]>()

    public readonly mouseDelta: Three.Vector2 = new Three.Vector2(0, 0)

    constructor(target: HTMLElement) {
        this.target = target
        window.addEventListener("keydown", this.onKeyDown)
        window.addEventListener("keyup", this.onKeyUp)
        this.target.addEventListener("mousemove", this.onMouseMove)
        this.target.addEventListener("mousedown", this.onMouseDown)
        window.addEventListener("mouseup", this.onMouseUp)
        window.addEventListener("blur", this.onBlur)
        this.target.addEventListener("contextmenu", this.onContextMenu)
    }

    private readonly onKeyDown = (key: KeyboardEvent): void => {
        if (key.repeat) return
        if (!this.keysDown.has(key.code)) {
            this.keysDown.add(key.code)
            this.keysPressed.add(key.code)
            this.keyDown.fire(key.code)
        }
    }

    private readonly onKeyUp = (key: KeyboardEvent): void => {
        if (this.keysDown.has(key.code)) {
            this.keysDown.delete(key.code)
            this.keysReleased.add(key.code)
            this.keyUp.fire(key.code)
        }
    }

    private readonly onMouseMove = (mouse: MouseEvent): void => {
        this.mouseDelta.x = mouse.movementX
        this.mouseDelta.y = mouse.movementY
        this.mouseMove.fire(this.mouseDelta)
    }

    private readonly onMouseDown = (mouse: MouseEvent): void => {
        if (!this.mousesDown.has(mouse.button)) {
            this.mousesDown.add(mouse.button)
            this.mouseDown.fire(mouse.button)
        }
    }

    private readonly onMouseUp = (mouse: MouseEvent): void => {
        if (this.mousesDown.has(mouse.button)) {
            this.mousesDown.delete(mouse.button)
            this.mouseUp.fire(mouse.button)
        }
    }

    private readonly onBlur = (): void => {
        const keysDown = new Set(this.keysDown)
        const mousesDown = new Set(this.mousesDown)
        this.keysDown.clear()
        this.mousesDown.clear()
        for (const key of keysDown) {
            this.keysReleased.add(key)
            this.keyUp.fire(key)
        }
        for (const mouse of mousesDown) {
            this.mouseUp.fire(mouse)
        }
        this.mouseDelta.set(0, 0)
        this.blur.fire()
    }

    private readonly onContextMenu = (event: Event): void => {
        event.preventDefault()
    }

    public destroy(): void {
        if (this.destroyed) return
        for (const value of Object.values(this)) {
            if (value instanceof Signal) value.disconnectAll()
        }
        this.exitPointerLock()
        window.removeEventListener("keydown", this.onKeyDown)
        window.removeEventListener("keyup", this.onKeyUp)
        window.removeEventListener("blur", this.onBlur)
        this.target.removeEventListener("mousemove", this.onMouseMove)
        this.target.removeEventListener("mousedown", this.onMouseDown)
        window.removeEventListener("mouseup", this.onMouseUp)
        this.target.removeEventListener("contextmenu", this.onContextMenu)
        this.onBlur()
        this.destroyed = true
    }

    /** Compatibility alias used by the old scene-tree lifecycle. */
    public dispose(): void {
        this.destroy()
    }

    isDown(key: string): boolean {
        return this.keysDown.has(key)
    }

    wasPressed(key: string): boolean {
        return this.keysPressed.has(key)
    }

    wasReleased(key: string): boolean {
        return this.keysReleased.has(key)
    }

    getAxis(negativeCode: string, positiveCode: string): number {
        const neg = this.isDown(negativeCode) ? 1 : 0
        const pos = this.isDown(positiveCode) ? 1 : 0
        return pos - neg
    }

    getVector(left: string, right: string, up: string, down: string): Three.Vector2 {
        const x = this.getAxis(left, right)
        const y = this.getAxis(down, up)
        const vector = new Three.Vector2(x, y)
        if (vector.lengthSq() > 1) vector.normalize()
        return vector
    }

    /** Clear one-frame edges and mouse delta. Called once after each rendered frame. */
    endFrame(): void {
        this.keysPressed.clear()
        this.keysReleased.clear()
        this.mouseDelta.set(0, 0)
    }

    get pointerLocked(): boolean {
        return document.pointerLockElement === this.target
    }

    requestPointerLock(): void {
        if (this.destroyed || this.pointerLocked) return
        try {
            const result: unknown = this.target.requestPointerLock?.()
            if (result instanceof Promise) result.catch(() => undefined)
        } catch {
            // Denied without a gesture; the UI can retry from a click.
        }
    }

    exitPointerLock(): void {
        if (document.pointerLockElement === this.target) document.exitPointerLock?.()
    }
}
