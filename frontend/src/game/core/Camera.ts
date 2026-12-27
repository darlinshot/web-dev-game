import { Node3D } from "./Node3D";
import * as Three from "three"

export abstract class Camera<T extends Three.Camera> extends Node3D<T> {
    private _pitch: number = 0
    private _yaw: number = 0

    get camera(): T { return this.object }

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
}

