import { Node3D } from "./Node3D";
import * as Three from "three"

export class Camera extends Node3D {
    readonly camera: Three.PerspectiveCamera

    private _pitch: number = 0
    private _yaw: number = 0
    private _fov: number = 70
    private _near: number = 0.1
    private _far: number = 1000
    
    constructor(name: string = "Camera") {
        super(name)
        this.camera = new Three.PerspectiveCamera(
            this._fov,
            1,
            this._near,
            this._far
        )
        this.camera.rotation.order = "YXZ"
    }

    get pitch(): number {
        return this._pitch
    }

    set pitch(value: number) {
        this._pitch = value
        //this.camera.rotation.x = value
    }

    get yaw(): number {
        return this._yaw
    }

    set yaw(value: number) {
        this._yaw = value
        //this.camera.rotation.y = value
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