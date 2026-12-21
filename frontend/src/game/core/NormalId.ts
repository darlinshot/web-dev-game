import * as Three from "three"

export const NormalId = {
  Right: 0,
  Top: 1,
  Back: 2,
  Left: 3,
  Bottom: 4,
  Front: 5,
} as const

export type NormalId = (typeof NormalId)[keyof typeof NormalId]

export function normalIdDirection(face: NormalId, target: Three.Vector3 = new Three.Vector3()): Three.Vector3 {
  switch (face) {
    case NormalId.Right:
      return target.set(1, 0, 0)
    case NormalId.Top:
      return target.set(0, 1, 0)
    case NormalId.Back:
      return target.set(0, 0, 1)
    case NormalId.Left:
      return target.set(-1, 0, 0)
    case NormalId.Bottom:
      return target.set(0, -1, 0)
    case NormalId.Front:
      return target.set(0, 0, -1)
  }
}
