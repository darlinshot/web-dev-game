import * as THREE from "three";
import { SceneTree } from "../core/SceneTree";
import { CameraNode } from "../nodes/CameraNode";
import { Character } from "../nodes/Character";
import { FollowTarget } from "../nodes/FollowTarget";
import { LightNode } from "../nodes/LightNode";
import { MeshNode } from "../nodes/MeshNode";
import { Skybox } from "../nodes/Skybox";
import { Spin } from "../nodes/Spin";

/**
 * Builds a small demo level that exercises the node system:
 * skybox, lights, a ground, a spinning cube, a controllable character,
 * and a camera that smoothly follows the character.
 */
export function buildTestLevel(tree: SceneTree): void {
  const root = tree.root;

  root.addChild(
    new Skybox("Sky", {
      kind: "gradient",
      top: 0x7ec8ff,
      bottom: 0xf2e6d0,
    }),
  );

  const ambient = new LightNode("Ambient", {
    kind: "ambient",
    color: 0xffffff,
    intensity: 0.45,
  });
  root.addChild(ambient);

  const sun = new LightNode("Sun", {
    kind: "directional",
    color: 0xfff2cc,
    intensity: 1.2,
    castShadow: true,
    shadowMapSize: 2048,
    shadowCameraSize: 12,
  });
  sun.position.set(6, 10, 4);
  // Point the directional light toward the origin/play area.
  if (sun.light instanceof THREE.DirectionalLight) {
    sun.light.target.position.set(0, 0, 0);
  }
  root.addChild(sun);

  const ground = MeshNode.plane(40, 40, 0x6b8e62, { receiveShadow: true });
  ground.rotation.x = -Math.PI / 2;
  ground.name = "Ground";
  root.addChild(ground);

  const cube = MeshNode.box(1.5, 0xff7a59, { castShadow: true, receiveShadow: true });
  cube.name = "SpinningCube";
  cube.position.set(-3, 1.2, 0);
  cube.addChild(new Spin("Spin", "y", 1.5));
  root.addChild(cube);

  // A second static prop to make lighting/shadows readable.
  const pillar = MeshNode.box([1, 2, 1], 0x8aa0b8, { castShadow: true, receiveShadow: true });
  pillar.name = "Pillar";
  pillar.position.set(3, 1, -2);
  root.addChild(pillar);

  const character = new Character("Player", { speed: 5, color: 0x4cc9f0 });
  character.position.set(0, 0, 2);
  root.addChild(character);

  const camera = new CameraNode("FollowCamera", { fov: 60, near: 0.1, far: 200 });
  // First-person: the camera follows the player position without a
  // lookAtTarget; yaw/pitch come from CameraNode's mouse look.
  camera.addChild(
    new FollowTarget("FollowTarget", character, {
      offset: new THREE.Vector3(0, 0, 0),
      sharpness: 4,
      lookAtTarget: null,
    }),
  );
  root.addChild(camera);
  camera.makeCurrent();
}
