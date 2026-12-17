import * as Three from "three"
import RAPIER from "@dimforge/rapier3d-compat"
import { Node3D } from "./Node3D"

export abstract class BasePart extends Node3D<Three.Object3D> {
  private _canCollide: boolean = true
  private _anchored: boolean = true
  private body: RAPIER.RigidBody | null = null
  private collider: RAPIER.Collider | null = null

  get canCollide(): boolean {
    return this._canCollide
  }

  set canCollide(toggle: boolean) {
    this._canCollide = toggle
  }

  get anchored(): boolean {
    return this._anchored
  }

  set anchored(toggle: boolean) {
    this._anchored = toggle
  }
}
