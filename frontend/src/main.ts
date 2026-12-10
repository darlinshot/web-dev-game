import "../style.css"

import * as three from 'three'

const scene = new three.Scene()

const cam = new three.PerspectiveCamera(70, window.innerWidth/window.innerHeight, 0.1, 1000)

const renderer = new three.WebGLRenderer({
    canvas: document.querySelector("#bg"),
})
renderer.setPixelRatio(window.devicePixelRatio)
renderer.setSize(window.innerWidth, window.innerHeight)
cam.position.setZ(30)

renderer.render(scene, cam)

const geometry = new three.TorusGeometry(10, 5, 16, 48)
const mat = new three.MeshBasicMaterial( { color: 0xFF6347, wireframe: true })
const torus = new three.Mesh(geometry, mat)

scene.add(torus)

function animate() {
    requestAnimationFrame(animate)

    renderer.render(scene, cam)
}

animate()
