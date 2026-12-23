import * as THREE from "three";
import { World } from "../core/World";
import { CollisionWorld } from "../collision/CollisionWorld";
import { CameraNode } from "../old_nodes/CameraNode";
import { Character } from "../old_nodes/Character";
import { FollowTarget } from "../old_nodes/FollowTarget";
import { LightNode } from "../old_nodes/LightNode";
import { MeshNode } from "../old_nodes/MeshNode";
import { Skybox } from "../old_nodes/Skybox";
import { Spin } from "../old_nodes/Spin";

/** First-person eye height above the character origin. */
const EYE_HEIGHT = 1.75;
const PLAYER_RADIUS = 0.35;

/**
 * Builds a small demo level that exercises the node system:
 * skybox, lights, a ground, static obstacles, a controllable character,
 * and a first-person camera that tracks the character.
 */
export function buildTestLevel(tree: World): void {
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

  // Static XZ collision shared by the player. Add every solid prop here.
  const collision = new CollisionWorld();

  const addStaticBox = (
    name: string,
    position: [number, number, number],
    size: [number, number, number],
    color: number,
  ): void => {
    const mesh = MeshNode.box(size, color, { castShadow: true, receiveShadow: true });
    mesh.name = name;
    mesh.position.set(position[0], position[1], position[2]);
    root.addChild(mesh);
    collision.addBox(position[0], position[2], size[0], size[2]);
  };

  // Perimeter walls keep the player inside the greybox play area.
  addStaticBox("WallNorth", [0, 1.5, -9], [18, 3, 0.5], 0x5f6459);
  addStaticBox("WallSouth", [0, 1.5, 9], [18, 3, 0.5], 0x5f6459);
  addStaticBox("WallWest", [-9, 1.5, 0], [0.5, 3, 18], 0x5f6459);
  addStaticBox("WallEast", [9, 1.5, 0], [0.5, 3, 18], 0x5f6459);

  addStaticBox("Pillar", [3, 1, -2], [1, 2, 1], 0x8aa0b8);
  addStaticBox("Crate", [-4, 0.75, 1], [1.5, 1.5, 1.5], 0x9a7b4f);

  const cube = MeshNode.box(1.5, 0xff7a59, { castShadow: true, receiveShadow: true });
  cube.name = "SpinningCube";
  cube.position.set(-3, 1.2, 0);
  cube.addChild(new Spin("Spin", "y", 1.5));
  root.addChild(cube);
  collision.addBox(-3, 0, 1.5, 1.5);

  const character = new Character("Player", {
    speed: 5,
    sprintMultiplier: 1.6,
    color: 0x4cc9f0,
    radius: PLAYER_RADIUS,
  });
  character.collision = collision;
  character.position.set(0, 0, 2);
  root.addChild(character);

  const camera = new CameraNode("FollowCamera", { fov: 60, near: 0.1, far: 200 });
  // First-person movement follows the camera yaw; the camera itself only
  // reads mouse look while pointer-locked.
  character.headingSource = () => camera.heading;
  // First-person: snap the eye to the player position plus eye height. Yaw and
  // pitch still come from CameraNode's pointer-lock mouse look.
  camera.addChild(
    new FollowTarget("FollowTarget", character, {
      offset: new THREE.Vector3(0, EYE_HEIGHT, 0),
      snap: true,
      lookAtTarget: null,
    }),
  );
  root.addChild(camera);
  camera.makeCurrent();
}
