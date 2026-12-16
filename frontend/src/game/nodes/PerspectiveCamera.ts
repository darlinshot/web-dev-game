import { Camera } from "@/game/core/Camera"
import * as Three from "three"

export class PerspectiveCamera extends Camera<Three.PerspectiveCamera> {
    private _fov: number = 70
    private _near: number = 0.1
    private _far: number = 1000
    
    constructor(name: string = "Camera") {
        super(name, new Three.PerspectiveCamera(
            70,
            1,
            0.1,
            1000
        ))
        this.camera.rotation.order = "YXZ"
    }

    get fov(): number {
        return this._fov
    }

    set fov(value: number) {
        this._fov = value
        this.updateProjectionMatrix()
    }

    get near(): number {
        return this._near
    }

    set near(value: number) {
        this._near = value
        this.updateProjectionMatrix()
    }

    get far(): number {
        return this._far
    }

    set far(value: number) {
        this._far = value
        this.updateProjectionMatrix()
    }

    updateProjectionMatrix(): void {
        this.camera.fov = this._fov
        this.camera.near = this._near
        this.camera.far = this._far
        this.camera.updateProjectionMatrix()
    }
}