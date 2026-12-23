import * as THREE from "three"
import { useEffect, useRef } from "react"
// World must be the first engine module evaluated: Physics -> BasePart -> Node3D
// -> World is a cycle, and starting from Node3D hits a temporal dead zone.
import { World } from "@/game/core/World"
import { NormalId } from "@/game/core/NormalId"
import type { Connection } from "@/game/core/Signal"
import { init } from "@/game/core/Physics"
import { BoxPart } from "@/game/nodes/BoxPart"
import { CharacterController } from "@/game/nodes/CharacterController"
import { CylinderPart } from "@/game/nodes/CylinderPart"
import { MeshPart } from "@/game/nodes/MeshPart"
import { PerspectiveCamera } from "@/game/nodes/PerspectiveCamera"
import { PointLight } from "@/game/nodes/PointLight"
import { SurfaceLight } from "@/game/nodes/SurfaceLight"
import meshUrl from "@/../../assets/meshes/scene.glb?url"
import skyUrl from "@/../../assets/textures/night_sky2.hdr?url"
import { DirectionalLight } from "@/game/nodes"
import { HDRLoader } from "three/examples/jsm/Addons.js"

const MOUSE_SENSITIVITY = 0.002
const EYE_HEIGHT = 1.8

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

    // Load sky texture as background (skybox/panorama)
    /*
    const loader = new THREE.TextureLoader()
    loader.load(skyUrl, (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace
      texture.mapping = THREE.EquirectangularReflectionMapping
      sceneWorld.scene.background = texture
    })
      */
    
    // Horror night: dark fallback with tight fog that swallows the distance
    sceneWorld.scene.fog = new THREE.Fog(0x050607, 8, 34)

    const renderer = sceneWorld.renderer
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))   // missing this = blurry on HiDPI screens
    renderer.setSize(container.clientWidth, container.clientHeight)
    renderer.toneMapping = THREE.ACESFilmicToneMapping             // or Three.AgXToneMapping
    renderer.toneMappingExposure = 1
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap

    const scene = sceneWorld.scene
    void (async () => {
      try {
        const hdr = await new HDRLoader().loadAsync(skyUrl)
        hdr.mapping = THREE.EquirectangularReflectionMapping
        scene.environment = hdr             // lights every PBR material
        scene.background = hdr              // the skybox
        scene.environmentIntensity = 0.4   // horror: keep it low
        scene.backgroundIntensity = 0.5
      }
      catch (error) {
        console.error(error)
      }
    })()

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

    const addMesh = (
      name: string,
      url: string,
      position: [number, number, number],
      size: [number, number, number] = [1, 1, 1],
    ): void => {
      const part = new MeshPart(name, url, { size })
      part.position.set(position[0], position[1], position[2])
      part.anchored = true
      part.canCollide = false
      part.parent = sceneWorld
    }

    // Static arena: walls hide the edge of the play area behind the fog.
    // Muted horror palette: dark brown/ochre ground, near-black walls
    /*
    addBox("Ground", [30, 0.5, 30], [0, -0.25, 0], 0x1a1612)
    addBox("WallNorth", [30, 3, 0.5], [0, 1.5, -14.75], 0x0d0c0a)
    addBox("WallSouth", [30, 3, 0.5], [0, 1.5, 14.75], 0x0d0c0a)
    addBox("WallWest", [0.5, 3, 30], [-14.75, 1.5, 0], 0x0d0c0a)
    addBox("WallEast", [0.5, 3, 30], [14.75, 1.5, 0], 0x0d0c0a)
    */

    // A low step exercises the controller's auto-step before the crates.
    addBox("Ground", [30, 0.5, 30], [0, -10.5, 0], 0x1a1612)
    addBox("Step", [3, 0.3, 3], [3, 0.15, -4], 0x2a2218)

    // Crates and props in muted browns/ochre - readable but not bright
    addBox("CrateA", [1.2, 1.2, 1.2], [2, 0.6, 1], 0x3d2f1f, false)
    addBox("CrateB", [1.2, 1.2, 1.2], [3.4, 0.6, 2.2], 0x3d2f1f, false)
    addBox("CrateC", [1, 1, 1], [2.7, 1.7, 1.6], 0x4a3a26, true)
    addBox("CrateD", [1.4, 0.8, 1], [-3, 0.4, 3], 0x2e2518, false)
    addBox("CrateE", [1, 1.4, 1], [-4.2, 0.7, -1], 0x362b1c, false)
    addBox("Slab", [2, 0.4, 1.2], [0.6, 0.2, 5], 0x2a2318, false)

    addBarrel("BarrelA", [1, 1.2, 1], [-1.8, 0.6, -3], 0x3a2a15)
    addBarrel("BarrelB", [0.9, 1, 0.9], [-1.2, 1.7, -3], 0x2d1f12)

    addMesh("TestMesh", meshUrl, [0, -10, 0])

    // Main practical light: sodium amber lamp - the primary warm source
    const lamp = new PointLight("Lamp")
    lamp.position.set(0, 5, 0)
    lamp.brightness = 48
    lamp.range = 2048 
    lamp.color.set(0xffb35c)
    lamp.shadows = true 
    lamp.parent = sceneWorld

    // Weak cold moonlight as subtle rim/fill only - never a clean blue wash
    const moon = new DirectionalLight("Moon")
    moon.position.set(6, 9, 5)
    moon.brightness = 100
    //moon.range = 40
    //moon.angle = 120
    moon.face = NormalId.Bottom
    moon.color.set(0x3a3f4a) // desaturated cold tint
    moon.shadows = true
    moon.parent = sceneWorld

    // Wall-mounted amber light on north wall (forecourt)
    const wallLight = new SurfaceLight("WallLight")
    wallLight.brightness = 8
    wallLight.range = 20
    wallLight.angle = 100
    wallLight.face = NormalId.Back
    wallLight.color.set(0xffa650)
    wallLight.parent = sceneWorld.findFirstChild("WallNorth") ?? sceneWorld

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
