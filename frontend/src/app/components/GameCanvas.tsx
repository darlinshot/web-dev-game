import * as THREE from "three"
import { useEffect, useRef } from "react"
// World must be the first engine module evaluated: Physics -> BasePart -> Node3D
// -> World is a cycle, and starting from Node3D hits a temporal dead zone.
import { World } from "@/game/core/World"
import { NormalId } from "@/game/core/NormalId"
import type { Connection } from "@/game/core/Signal"
import { init } from "@/game/core/Physics"
import { CharacterController } from "@/game/nodes/CharacterController"
import { PerspectiveCamera } from "@/game/nodes/PerspectiveCamera"
import { spawnBox, spawnCylinder, spawnMesh } from "@/game/modules/PartSpawner"
import { spawnDirectionalLight, spawnPointLight } from "@/game/modules/LightSpawner"
import meshUrl from "@/assets/meshes/scene.glb?url"
import skyUrl from "@/assets/textures/night_sky2.hdr?url"
import { HDRLoader } from "three/examples/jsm/Addons.js"

import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { EffectComposer } from "three/examples/jsm/Addons.js"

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
    sceneWorld.scene.fog = new THREE.Fog(0x0f0f0d, 8, 36)

    const renderer = sceneWorld.renderer
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))   // missing this = blurry on HiDPI screens
    renderer.setSize(container.clientWidth, container.clientHeight)
    //renderer.toneMapping = THREE.ACESFilmicToneMapping             // or Three.AgXToneMapping
    //renderer.toneMappingExposure = 1
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap

    const scene = sceneWorld.scene
    void (async () => {
      try {
        const hdr = await new HDRLoader().loadAsync(skyUrl)
        hdr.mapping = THREE.EquirectangularReflectionMapping
        scene.environment = hdr             // lights every PBR material
        scene.background = hdr              // the skybox
        scene.environmentIntensity = 0.8   // horror: keep it low
        scene.backgroundIntensity = 0.5
      }
      catch (error) {
        console.error(error)
      }
    })()

    // Sparse ground and props; the glb scene supplies the station detail.
    spawnBox(sceneWorld, "Ground", [30, 0.5, 30], [0, -10.5, 0], 0x1a1612)
    spawnBox(sceneWorld, "CrateA", [1.2, 1.2, 1.2], [2, 0.6, 1], 0x3d2f1f, false)
    spawnBox(sceneWorld, "CrateB", [1.2, 1.2, 1.2], [3.4, 0.6, 2.2], 0x3d2f1f, false)
    spawnCylinder(sceneWorld, "BarrelA", [1, 1.2, 1], [-1.8, 0.6, -3], 0x3a2a15)

    spawnMesh(sceneWorld, "TestMesh", meshUrl, [0, -10, 0])

    // Ceiling lights: sodium amber practicals spaced across the station.
    const ceilingPositions: [number, number][] = [
      [-6, -6], [0, -6], [6, -6],
      [-6, 6], [0, 6], [6, 6],
    ]
    ceilingPositions.forEach(([x, z], index) => {
      const lamp = spawnPointLight(sceneWorld, `CeilingLamp${index + 1}`, [x, 5, z])
      lamp.shadows = true
      lamp.brightness = 20
      lamp.range = 256
      lamp.color.set(0xffb35c)
    })

    // Weak cold moonlight as subtle rim/fill only - never a clean blue wash
    const moon = spawnDirectionalLight(sceneWorld, "Moon", [6, 9, 5])
    moon.brightness = 2
    //moon.range = 40
    //moon.angle = 120
    moon.face = NormalId.Bottom
    moon.shadows = true
    moon.color.set(0x3a3f4a) // desaturated cold tint
    moon.shadows = true

    const playerCamera = new PerspectiveCamera()
    playerCamera.parent = sceneWorld
    sceneWorld.camera = playerCamera
    playerCamera.camera.position.set(0, EYE_HEIGHT, 6)

    if (world.camera) {
      console.log("Atempting to add AO")
      // 1. Initialize EffectComposer
      const composer = new EffectComposer(world.renderer);

      // 2. Base scene render pass
      const renderPass = new RenderPass(world.scene, world.camera);
      composer.addPass(renderPass);

      // 3. Add GTAO pass
      const gtaoPass = new GTAOPass(world.scene, world.camera, window.innerWidth, window.innerHeight);
      gtaoPass.output = GTAOPass.OUTPUT.Default; // Composites AO with the rendered scene
      gtaoPass.blendIntensity = 1.0;

      // Optional: Tune radius and distance to match your world scale
      /*
      gtaoPass.updateGtaoMaterial({
        radius: 0.5,
        distanceExponent: 1.0,
        thickness: 1.0,
        scale: 1.0,
        samples: 16
      });
      */
      composer.addPass(gtaoPass);
      const outputPass = new OutputPass();
      composer.addPass(outputPass);

      world.composer = composer
    }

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
