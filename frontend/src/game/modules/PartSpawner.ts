// World must be evaluated before the node modules: Physics -> BasePart ->
// Node3D -> World is a cycle, and starting from Node3D hits a temporal dead zone.
import { World } from "@/game/core/World"
import { BoxPart } from "@/game/nodes/BoxPart"
import { CylinderPart } from "@/game/nodes/CylinderPart"
import { MeshPart } from "@/game/nodes/MeshPart"

/** Spawns a box part into a world; tweak its public properties after creation. */
export function spawnBox(
  parent: World,
  name: string,
  size: [number, number, number],
  position: [number, number, number],
  color: number,
  anchored: boolean = true,
): BoxPart {
  const part = new BoxPart(name, size, color, anchored)
  part.position.set(position[0], position[1], position[2])
  part.parent = parent
  return part
}

/** Spawns a faceted cylinder part into a world. */
export function spawnCylinder(
  parent: World,
  name: string,
  size: [number, number, number],
  position: [number, number, number],
  color: number,
  anchored: boolean = false,
): CylinderPart {
  const part = new CylinderPart(name, size, color, anchored)
  part.position.set(position[0], position[1], position[2])
  part.parent = parent
  return part
}

/** Spawns a glTF/glb part into a world. Its collider follows the loaded mesh. */
export function spawnMesh(
  parent: World,
  name: string,
  url: string,
  position: [number, number, number],
): MeshPart {
  const part = new MeshPart(name, url)
  part.position.set(position[0], position[1], position[2])
  part.parent = parent
  part.setShadows(false)
  return part
}
