import * as THREE from "three"
import { useEffect, useRef } from "react"
// World must be the first engine module evaluated: Physics -> BasePart -> Node3D
// -> World is a cycle, and starting from Node3D hits a temporal dead zone.
import { World } from "@/game/core/World"
import { NormalId } from "@/game/core/NormalId"
import type { Connection } from "@/game/core/Signal"
import { init } from "@/game/core/Physics"
import { Character } from "@/game/modules/Character"
//import { Character } from "@/game/modules/OldCharacterController"
import { PerspectiveCamera } from "@/game/nodes/PerspectiveCamera"
import { spawnMesh } from "@/game/modules/PartSpawner"
import { spawnDirectionalLight, spawnSpotLight } from "@/game/modules/LightSpawner"
import meshUrl from "@/assets/meshes/scene.glb?url"
import skyUrl from "@/assets/textures/night_sky2.hdr?url"
import { HDRLoader } from "three/examples/jsm/Addons.js"

import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { EffectComposer } from "three/examples/jsm/Addons.js"
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
//import { Input } from "@/game"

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
    
    sceneWorld.scene.fog = new THREE.Fog(0x5875a3, 4, 36)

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
        scene.backgroundIntensity = 5
      }
      catch (error) {
        console.error(error)
      }
    })()

    spawnMesh(sceneWorld, "TestMesh", meshUrl, [0, 0, 0])

    // Interior ceiling fixtures matching Blender's StoreLight_1..6_LightObj grid
    // (Blender Z-up -> glTF Y-up: (x, y, z) -> (x, z, -y)). Placed just below
    // the roof underside (y = 3.0) so the roof does not shadow its own lights.
    const storeLightPositions: [number, number][] = [
      [-5.5, -3.0], [-2.0, -3.0], [1.5, -3.0],
      [-5.5, -9.0], [-2.0, -9.0], [1.5, -9.0],
    ]
    const STORE_LIGHT_HEIGHT = 2.88
    const STORE_LIGHT_ENERGY = 60
    /*
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 2);
    hemiLight.position.set(0, 2., 0);
    scene.add(hemiLight);
    */
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(ambientLight);


    storeLightPositions.forEach(([x, z], index) => {
      const lamp = spawnSpotLight(sceneWorld, `StoreLight_${index + 1}_LightObj`, [x, STORE_LIGHT_HEIGHT, z])
      lamp.face = NormalId.Bottom
      lamp.brightness = STORE_LIGHT_ENERGY / Math.PI
      lamp.angle = 160 // wide cone approximating Blender's PI spread
      lamp.range = 12
      lamp.color.setRGB(1.0, 0.85, 0.7)
      lamp.shadows = false
    })

    // Low warm fill so ceiling and upper walls are not crushed to black under the roof.
    scene.add(new THREE.AmbientLight(0xc9a47a, 0.25))

    // Weak cold moonlight as subtle rim/fill only - never a clean blue wash
    const moon = spawnDirectionalLight(sceneWorld, "Moon", [0, 15, 0])
    moon.brightness = 10
    moon.face = NormalId.Bottom
    moon.shadows = true
    moon.color.set(0x5875a3) // desaturated cold tint
    moon.shadows = false

    const playerCamera = new PerspectiveCamera()
    sceneWorld.camera = playerCamera

    if (world.camera) {
      // 1. Initialize EffectComposer
      const composer = new EffectComposer(world.renderer);

      // 2. Base scene render pass
      const renderPass = new RenderPass(world.scene, world.camera);
      composer.addPass(renderPass);

      const resolution = new THREE.Vector2(window.innerWidth, window.innerHeight);
      const strength = 0.5;   // Intensity of the glow (default: 1)
      const radius = 0.9;     // Spread of the glow, range [0, 1]
      const threshold = 2; // Brightness cutoff; anything brighter than this glows

      const bloomPass = new UnrealBloomPass(resolution, strength, radius, threshold);
      composer.addPass(bloomPass);

   

      // 3. Add GTAO pass
      const gtaoPass = new GTAOPass(world.scene, world.camera, window.innerWidth, window.innerHeight);
      gtaoPass.output = GTAOPass.OUTPUT.Default; // Composites AO with the rendered scene
      gtaoPass.blendIntensity = 0.5;

      // Optional: Tune radius and distance to match your world scale
      gtaoPass.updateGtaoMaterial({
        radius: 0.5,
        distanceExponent: 1.0,
        thickness: 1.0,
        scale: 1.0,
        samples: 16
      });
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

    /*
    const player = new Character("Player", sceneWorld.input, playerCamera)
    player.position.set(0, 10, 6)
    player.parent = sceneWorld

    // Follow the character: parenting makes the camera inherit the player's
    // transform, so the mouse-look handler only ever touches local rotation.
    // The player object origin is at the character's feet, so the camera sits
    // EYE_HEIGHT above them.
    playerCamera.parent = player
    playerCamera.camera.position.set(0, EYE_HEIGHT, 0)
      */

    /*
    const plr = new Character("Character")
    plr.parent = sceneWorld
    plr.camera = playerCamera
    plr.input = new Input(container)
    plr.position.set(0, 10, 0)
      */

    // New Character (dynamic body, feet-origin position, state-machine movement).
    const player = new Character("Player", sceneWorld.input, playerCamera)
    player.position.set(0, 10, 0) // feet position; the dynamic body falls natively
    player.parent = sceneWorld

    // Follow the character: parenting makes the camera inherit the player's
    // transform, so the mouse-look handler only ever touches local rotation.
    // The player object origin is at the feet, so the camera sits EYE_HEIGHT above them.
    playerCamera.parent = player
    playerCamera.camera.position.set(0, EYE_HEIGHT, 0)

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
