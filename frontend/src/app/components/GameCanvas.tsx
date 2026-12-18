import * as THREE from "three"
import { useEffect, useRef } from "react"
// World must be the first engine module evaluated: Physics -> BasePart -> Node3D
// -> World is a cycle, and starting from Node3D hits a temporal dead zone.
import { World } from "@/game/core/World"
import { Node3D } from "@/game/core/Node3D"
import type { Connection } from "@/game/core/Signal"
import { init } from "@/game/core/Physics"
import { BoxPart } from "@/game/nodes/BoxPart"
import { CharacterController } from "@/game/nodes/CharacterController"
import { CylinderPart } from "@/game/nodes/CylinderPart"
import { PerspectiveCamera } from "@/game/nodes/PerspectiveCamera"
import { ColorEnvironment } from 'three/addons/environments/ColorEnvironment.js';

const MOUSE_SENSITIVITY = 0.002
const EYE_HEIGHT = 1.6

let physicsReady: Promise<void> | null = null

function ensurePhysics(): Promise<void> {
  physicsReady ??= init()
  return physicsReady
}

function createPlayground(container: HTMLDivElement): () => void {
  let world: World | null = null
  let mouseLook: Connection<[THREE.Vector2]> | null = null
  let requestPointerLock: (() => void) | null = null
  let resizeObserver: ResizeObserver | null = null
  let stopped = false

  // Parent wrappers have no definite height, so size directly to the viewport.
  container.style.position = "fixed"
  container.style.inset = "0"
  container.style.width = "100vw"
  container.style.height = "100vh"
  container.style.minHeight = "0"
  container.style.margin = "0"
  container.style.overflow = "hidden"
  container.style.background = "#050607"

  const cleanup = (): void => {
    if (!world || stopped) return

    const current = world
    world = null
    stopped = true
    current.stop()

    resizeObserver?.disconnect()
    resizeObserver = null
    mouseLook?.disconnect()
    mouseLook = null
    if (requestPointerLock) {
      container.removeEventListener("click", requestPointerLock)
      requestPointerLock = null
    }

    current.destroy()
    current.input?.destroy()
    current.renderer.dispose()
    current.renderer.domElement.remove()

    // Defensive guard: never leave an orphan canvas behind.
    container.querySelectorAll("canvas").forEach((canvas) => canvas.remove())
  }

  try {
    const sceneWorld = new World("Game", container)
    world = sceneWorld
    const pmremGenerator = new THREE.PMREMGenerator(world.renderer);
    const colorEnv = new ColorEnvironment(0x4488ff); // Your desired tint
    const envMap = pmremGenerator.fromScene(colorEnv).texture;
    
    world.scene.environment = envMap;
    world.scene.environmentIntensity = 0.8; // Optional: adjust brightness [0.6.2]

    // Clean up temporary objects when done
    colorEnv.dispose();
    pmremGenerator.dispose();

    sceneWorld.scene.background = new THREE.Color(0x89cde6)
    sceneWorld.scene.background.set('#97d2e8');
    sceneWorld.scene.fog = new THREE.Fog(0x89cde6, 60, 90)

    const addBox = (
      name: string,
      size: [number, number, number],
      position: [number, number, number],
      color: number,
      anchored: boolean = true,
    ): void => {
      const part = new BoxPart(name, size, color, anchored)
      part.position.set(position[0], position[1], position[2])
      part.parent = sceneWorld
    }

    const addBarrel = (
      name: string,
      size: [number, number, number],
      position: [number, number, number],
      color: number,
    ): void => {
      const part = new CylinderPart(name, size, color)
      part.position.set(position[0], position[1], position[2])
      part.parent = sceneWorld
    }

    // Static arena: walls hide the edge of the play area behind the fog.
    addBox("Ground", [30, 0.5, 30], [0, -0.25, 0], 0x343a30)
    addBox("WallNorth", [30, 3, 0.5], [0, 1.5, -14.75], 0x3a3b34)
    addBox("WallSouth", [30, 3, 0.5], [0, 1.5, 14.75], 0x3a3b34)
    addBox("WallWest", [0.5, 3, 30], [-14.75, 1.5, 0], 0x3a3b34)
    addBox("WallEast", [0.5, 3, 30], [14.75, 1.5, 0], 0x3a3b34)

    // A low step exercises the controller's auto-step before the crates.
    addBox("Step", [3, 0.3, 3], [3, 0.15, -4], 0x4b4436)

    addBox("CrateA", [1.2, 1.2, 1.2], [2, 0.6, 1], 0x6b543a, false)
    addBox("CrateB", [1.2, 1.2, 1.2], [3.4, 0.6, 2.2], 0x6b543a, false)
    addBox("CrateC", [1, 1, 1], [2.7, 1.7, 1.6], 0x7a5f40, false)
    addBox("CrateD", [1.4, 0.8, 1], [-3, 0.4, 3], 0x554733, false)
    addBox("CrateE", [1, 1.4, 1], [-4.2, 0.7, -1], 0x5f4c34, false)
    addBox("Slab", [2, 0.4, 1.2], [0.6, 0.2, 5], 0x4f4a3c, false)

    addBarrel("BarrelA", [1, 1.2, 1], [-1.8, 0.6, -3], 0x8a5b35)
    addBarrel("BarrelB", [0.9, 1, 0.9], [-1.2, 1.7, -3], 0x74452b)

    const ambient = new Node3D("Ambient", new THREE.AmbientLight(0xb8c0c4, 0.55))
    ambient.parent = sceneWorld

    const lamp = new Node3D("Lamp", new THREE.PointLight(0xffb35c, 16, 20))
    lamp.position.set(0, 3.5, -2)
    lamp.parent = sceneWorld

    const moon = new Node3D("Moon", new THREE.DirectionalLight(0x9fb4c4, 7))
    moon.position.set(6, 9, 5)
    moon.parent = sceneWorld

    const playerCamera = new PerspectiveCamera()
    playerCamera.parent = sceneWorld
    sceneWorld.camera = playerCamera
    playerCamera.camera.position.set(0, EYE_HEIGHT, 6)

    const resize = (): void => {
      const width = Math.max(1, Math.floor(container.clientWidth))
      const height = Math.max(1, Math.floor(container.clientHeight))
      sceneWorld.renderer.setSize(width, height, false)
      playerCamera.camera.aspect = width / height
      playerCamera.camera.updateProjectionMatrix()
    }

    resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(container)
    resize()

    requestPointerLock = (): void => {
      if (!sceneWorld.paused) sceneWorld.input?.requestPointerLock()
    }
    container.addEventListener("click", requestPointerLock)

    mouseLook = sceneWorld.input?.mouseMove.connect((delta: THREE.Vector2) => {
      if (sceneWorld.input?.pointerLocked === false) return
      playerCamera.yaw -= delta.x * MOUSE_SENSITIVITY
      playerCamera.pitch = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(
        THREE.MathUtils.radToDeg(playerCamera.pitch - delta.y * MOUSE_SENSITIVITY),
        -89,
        89,
      ))
      playerCamera.camera.rotation.set(playerCamera.pitch, playerCamera.yaw, 0)
    }) ?? null

    const player = new CharacterController("Player", {
      input: sceneWorld.input,
      headingSource: () => playerCamera.yaw,
      camera: playerCamera,
      eyeHeight: EYE_HEIGHT,
    })
    player.position.set(0, 0, 6)
    player.parent = sceneWorld

    sceneWorld.renderer.domElement.style.display = "block"
    sceneWorld.renderer.domElement.style.width = "100%"
    sceneWorld.renderer.domElement.style.height = "100%"
    container.appendChild(sceneWorld.renderer.domElement)

    sceneWorld.start()
  } catch (error) {
    console.error("NIGHT SHIFT: failed to start the physics demo scene.", error)
    cleanup()
  }

  return cleanup
}

export function GameCanvas() {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let cancelled = false
    let teardown: (() => void) | null = null

    void ensurePhysics().then(() => {
      if (cancelled) return
      teardown = createPlayground(container)
    }).catch((error: unknown) => {
      console.error("NIGHT SHIFT: failed to initialize Rapier.", error)
    })

    return () => {
      cancelled = true
      teardown?.()
      teardown = null
    }
  }, [])

  return (
    <div ref={containerRef}>
      <div style={{
        position: "fixed",
        left: 16,
        bottom: 14,
        zIndex: 2,
        pointerEvents: "none",
        color: "#c9b89a",
        font: "12px/1.5 ui-monospace, monospace",
        letterSpacing: "0.08em",
        textShadow: "0 1px 3px #000",
      }}>
        WASD move · Shift sprint · Space jump · Click to look · Esc release cursor
      </div>
    </div>
  )
}
