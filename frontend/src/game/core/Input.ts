import { Signal } from "./Signal"
import * as Three from "three"

// Event-driven Input class, moving on from previous frame-based class.

export class Input {
    private readonly target: HTMLElement
    private keysDown: Set<string> = new Set<string>()
    private mousesDown: Set<number> = new Set<number>()
    private destroyed: boolean = false

    public keyDown: Signal<[key: string]> = new Signal<[key: string]>()
    public keyUp: Signal<[key: string]> = new Signal<[key: string]>()
    public mouseDown: Signal<[mouse: number]> = new Signal<[mouse: number]>()
    public mouseUp: Signal<[mouse: number]> = new Signal<[mouse: number]>()
    public mouseMove: Signal<[delta: Three.Vector2]> = new Signal<[delta: Three.Vector2]>()

    public blur: Signal<[]> = new Signal<[]>

    // Feel free to manipulate mouseDelta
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
            this.keyDown.fire(key.code)
        }
    }

    private readonly onKeyUp = (key: KeyboardEvent): void => {
        if (this.keysDown.has(key.code)) {
            this.keysDown.delete(key.code)
            this.keyUp.fire(key.code)
        }
    }

    private readonly onMouseMove = (mouse: MouseEvent): void => {
        this.mouseDelta.x += mouse.movementX
        this.mouseDelta.y += mouse.movementY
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
        // Make shallow copies of keysDown and mousesDown
        const keysDown = new Set(this.keysDown)
        const mousesDown = new Set(this.mousesDown)

        this.keysDown.clear()
        this.mousesDown.clear()

        for (const key of keysDown) {
            this.keyUp.fire(key)
        }

        for (const mouse of mousesDown) {
            this.mouseUp.fire(mouse)
        }

        this.mouseDelta.set(0, 0)
    }

    private readonly onContextMenu = (event: Event): void => {
        event.preventDefault()
    }

    public destroy(): void {
        if (this.destroyed) return

        for (const [key, value] of Object.entries(this)) {
            if (key === "name" || key === "destroyed" || key === "maid") continue

            if (value instanceof Signal) {
                value.disconnectAll()
            }
        }

        this.exitPointerLock();
        window.removeEventListener("keydown", this.onKeyDown);
        window.removeEventListener("keyup", this.onKeyUp);
        window.removeEventListener("blur", this.onBlur);
        this.target.removeEventListener("mousemove", this.onMouseMove);
        this.target.removeEventListener("mousedown", this.onMouseDown);
        window.removeEventListener("mouseup", this.onMouseUp);
        this.target.removeEventListener("contextmenu", this.onContextMenu);
        this.onBlur();

        this.destroyed = true

    }

    // Helper functions
    isDown(key: string): boolean {
        return this.keysDown.has(key)
    }

    getAxis(negativeCode: string, positiveCode: string): number {
        const neg = this.isDown(negativeCode) ? 1 : 0;
        const pos = this.isDown(positiveCode) ? 1 : 0;
        return pos - neg;
    }

    getVector(
        left: string,
        right: string,
        up: string,
        down: string,
    ): Three.Vector2 {
        const x = this.getAxis(left, right);
        const y = this.getAxis(down, up);
        const v = new Three.Vector2(x, y);
        if (v.lengthSq() > 1) v.normalize();
        return v;
    }

    /** Whether this input's target currently owns pointer lock. */
    get pointerLocked(): boolean {
        return document.pointerLockElement === this.target;
    }

    /**
     * Request pointer lock on the target element. Caller chooses when to do this.
     *
     * Browsers require a user gesture, so failures are non-fatal: the UI can call
     * this again from a click. Re-requesting while already locked is a no-op.
     */
    requestPointerLock(): void {
        if (this.destroyed || this.pointerLocked) return;
        try {
            const result: unknown = this.target.requestPointerLock?.();
            if (result instanceof Promise) {
                // Denied without a gesture (e.g. mount-time request); retry on click.
                result.catch(() => undefined);
            }
        } catch {
            // Older browsers can throw synchronously; treat it as a denied request.
        }
    }

    /** Exit pointer lock if active. */
    exitPointerLock(): void {
        if (document.pointerLockElement === this.target) {
            document.exitPointerLock?.();
        }
    }
}