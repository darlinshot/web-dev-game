import * as THREE from "three"
import { useEffect, useRef } from "react"
import { Node3D } from "@/game/core/Node3D"
import { World } from "@/game/core/World"
import { PerspectiveCamera } from "@/game/nodes/PerspectiveCamera"

const MOUSE_SENSITIVITY = 0.002

export function GameCanvas() {
    const containerRef = useRef<HTMLDivElement>(null)
    const worldRef = useRef<World | null>(null)

    useEffect(() => {
        const container = containerRef.current
        if (!container) return

        // Parent wrappers have no definite height, so size directly to the viewport.
        container.style.position = "fixed"
        container.style.inset = "0"
        container.style.width = "100vw"
        container.style.height = "100vh"
        container.style.minHeight = "0"
        container.style.margin = "0"
        container.style.overflow = "hidden"
        container.style.background = "#050607"

        const resources: Array<{ dispose(): void }> = []
        let tree: World | null = null
        let resizeObserver: ResizeObserver | null = null
        let requestPointerLock: (() => void) | null = null

        const cleanup = (): void => {
            if (!tree) return

            const current = tree
            tree = null
            current.stop()

            resizeObserver?.disconnect()
            resizeObserver = null
            if (requestPointerLock) {
                container.removeEventListener("click", requestPointerLock)
                requestPointerLock = null
            }

            current.destroy()
            current.input?.destroy()

            for (const resource of resources) resource.dispose()
            current.renderer.dispose()
            current.renderer.domElement.remove()

            // Defensive guard: never leave an orphan canvas behind.
            container.querySelectorAll("canvas").forEach((canvas) => canvas.remove())
            worldRef.current = null
        }

        try {
            const world = new World("Game", container)
            tree = world
            worldRef.current = world

            world.scene.background = new THREE.Color(0x07090a)
            world.scene.fog = new THREE.Fog(0x07090a, 8, 26)

            const addBox = (
                name: string,
                size: [number, number, number],
                position: [number, number, number],
                color: number,
            ): Node3D<THREE.Object3D> => {
                const geometry = new THREE.BoxGeometry(size[0], size[1], size[2])
                const material = new THREE.MeshLambertMaterial({ color })
                resources.push(geometry, material)

                const node = new Node3D(name, new THREE.Mesh(geometry, material))
                node.position.set(position[0], position[1], position[2])
                node.parent = world
                return node
            }

            const groundGeometry = new THREE.PlaneGeometry(32, 32)
            const groundMaterial = new THREE.MeshLambertMaterial({
                color: 0x343a30,
                side: THREE.DoubleSide,
            })
            resources.push(groundGeometry, groundMaterial)

            const ground = new Node3D("Ground", new THREE.Mesh(groundGeometry, groundMaterial))
            ground.rotation.x = -Math.PI / 2
            ground.parent = world

            addBox("Road", [4, 0.05, 26], [0, 0.03, 0], 0x202322)
            addBox("Station", [8, 3, 4], [0, 1.5, -7], 0x564231)
            addBox("StationSign", [5, 0.8, 0.2], [0, 2.7, -4.9], 0x8a3229)
            addBox("PumpLeft", [0.8, 1.6, 0.8], [-2, 0.8, -4.2], 0x9a5b35)
            addBox("PumpRight", [0.8, 1.6, 0.8], [2, 0.8, -4.2], 0x9a5b35)
            addBox("Crate", [1.2, 1.2, 1.2], [3.5, 0.6, 1], 0x6b543a)
            addBox("Barrier", [3, 0.8, 0.5], [-4, 0.4, 2], 0x4c4f48)

            const ambient = new Node3D("Ambient", new THREE.AmbientLight(0xb8c0c4, 0.7))
            ambient.parent = world

            const lamp = new Node3D("Lamp", new THREE.PointLight(0xffb35c, 14, 18))
            lamp.position.set(0, 3.2, -3)
            lamp.parent = world

            const moon = new Node3D("Moon", new THREE.DirectionalLight(0x9fb4c4, 10))
            moon.position.set(5, 8, 4)
            moon.parent = world

            const playerCamera = new PerspectiveCamera()
            playerCamera.parent = world

            world.camera = playerCamera

            const resize = (): void => {
                const width = Math.max(1, Math.floor(container.clientWidth))
                const height = Math.max(1, Math.floor(container.clientHeight))
                world.renderer.setSize(width, height, false)
                playerCamera.camera.aspect = width / height
                playerCamera.camera.updateProjectionMatrix()
            }

            resizeObserver = new ResizeObserver(resize)
            resizeObserver.observe(container)
            resize()

            requestPointerLock = (): void => {
                if (!world.paused) world.input?.requestPointerLock()
            }
            container.addEventListener("click", requestPointerLock)

            world.renderer.domElement.style.display = "block"
            world.renderer.domElement.style.width = "100%"
            world.renderer.domElement.style.height = "100%"
            container.appendChild(world.renderer.domElement)

            playerCamera.camera.position.set(0, 10, 0)
            world.input?.mouseMove.connect((delta: THREE.Vector2) => {
                if (world.input?.pointerLocked === false) return
                playerCamera.yaw -= delta.x * MOUSE_SENSITIVITY;
                playerCamera.pitch = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(
                    THREE.MathUtils.radToDeg( playerCamera.pitch - delta.y * MOUSE_SENSITIVITY),
                    -89,
                    89
                ))

                playerCamera.camera.rotation.set(
                    playerCamera.pitch,
                    playerCamera.yaw,
                    0
                );
            })

            world.start()
        } catch (error) {
            console.error("NIGHT SHIFT: failed to start the demo scene.", error)
            cleanup()
        }

        return cleanup
    }, [])

    return (
        <div ref={containerRef}>
        </div>
    )
}
