// World must be evaluated before the node modules: Physics -> BasePart ->
// Node3D -> World is a cycle, and starting from Node3D hits a temporal dead zone.
import { World } from "@/game/core/World"
import { DirectionalLight } from "@/game/nodes/DirectionalLight"
import { PointLight } from "@/game/nodes/PointLight"
import { SpotLight } from "@/game/nodes/SpotLight"
import { SurfaceLight } from "@/game/nodes/SurfaceLight"

/** Spawns a point light into a world; tweak brightness/range/color/shadows after creation. */
export function spawnPointLight(
  parent: World,
  name: string,
  position: [number, number, number],
): PointLight {
  const light = new PointLight(name)
  light.position.set(position[0], position[1], position[2])
  light.parent = parent
  return light
}

/** Spawns a directional light into a world; the face property sets its direction. */
export function spawnDirectionalLight(
  parent: World,
  name: string,
  position: [number, number, number],
): DirectionalLight {
  const light = new DirectionalLight(name)
  light.position.set(position[0], position[1], position[2])
  light.parent = parent
  return light
}

/** Spawns a spotlight into a world; the face and angle properties set its cone. */
export function spawnSpotLight(
  parent: World,
  name: string,
  position: [number, number, number],
): SpotLight {
  const light = new SpotLight(name)
  light.position.set(position[0], position[1], position[2])
  light.parent = parent
  return light
}

/** Spawns a surface light; parent it to a BasePart to place it on that face. */
export function spawnSurfaceLight(
  parent: World,
  name: string,
): SurfaceLight {
  const light = new SurfaceLight(name)
  light.parent = parent
  return light
}
