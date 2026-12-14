import { Node } from "./Node"
import * as THREE from "three"

export class SceneTree extends Node {
    readonly scene: THREE.Scene
    readonly container: HTMLElement
    readonly renderer: THREE.WebGLRenderer

    private rafId: number | null = null

    private readonly loop = (t: number) => {
        this.assertNotDestroyed()
        this.rafId = requestAnimationFrame(this.loop)

    };

    constructor(name: string, container: HTMLElement) {
        super(name)
        this.scene = new THREE.Scene()
        this.container = container
        this.renderer = new THREE.WebGLRenderer()
    }

}