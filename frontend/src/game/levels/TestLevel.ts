import * as THREE from "three";
import { SceneTree } from "../core/SceneTree";
import { CollisionWorld } from "../collision/CollisionWorld";
import { CameraNode } from "../nodes/CameraNode";
import { Character } from "../nodes/Character";
import { FollowTarget } from "../nodes/FollowTarget";
import { LightNode } from "../nodes/LightNode";
import { MeshNode } from "../nodes/MeshNode";
import { ModelNode } from "../nodes/ModelNode";
import { Skybox } from "../nodes/Skybox";
import { Spin } from "../nodes/Spin";
import { InteractionSystem } from "../nodes/InteractionSystem";
import { DoorNode } from "../nodes/DoorNode";
import { LightSwitchNode } from "../nodes/LightSwitchNode";
import { ObjectiveManager } from "../nodes/ObjectiveManager";
import { FuelPumpNode } from "../nodes/FuelPumpNode";
import { ShelfNode } from "../nodes/ShelfNode";
import { InputMapper, InputBuffer } from "../input";
import { createNightOneTaskDefinitions } from "../objectives/objectiveTracker";

/** First-person eye height above the character origin. */
const EYE_HEIGHT = 1.75;
const PLAYER_RADIUS = 0.35;

/** Static greybox driver capsule at fuel pumps. */
const DRIVER_CAPSULE_HEIGHT = 1.8;
const DRIVER_CAPSULE_RADIUS = 0.35;

/**
 * Builds a small demo level that exercises the node system:
 * skybox, lights, a ground, static obstacles, a controllable character,
 * a first-person camera, an interaction system with door/light-switch,
 * and an objective system with fuel pumps and shelf.
 * Calls the onTargetChange callback when interaction targets change.
 * Calls the onObjectiveChange callback when objective snapshots change.
 * @param onTargetChange called when the current interaction target description changes
 * @param onObjectiveChange called when the objective snapshot changes
 */
export function buildTestLevel(
  tree: SceneTree,
  onTargetChange: (description: string | null) => void = () => {},
  onObjectiveChange: (snapshot: import("../objectives/objectiveTracker").ObjectiveSnapshot) => void = () => {},
): void {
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

  // Input mapper for runtime remappable bindings
  const inputMapper = new InputMapper();
  // Input buffer for reliable edge-triggered action consumption across fixed steps
  const inputBuffer = new InputBuffer();
  // Register input buffer with SceneTree for lifecycle management (pause/resume/clear)
  tree.registerInputBuffer(inputBuffer);

  const character = new Character("Player", {
    speed: 5,
    sprintMultiplier: 1.6,
    color: 0x4cc9f0,
    radius: PLAYER_RADIUS,
  });
  character.collision = collision;
  character.inputMapper = inputMapper;
  character.inputBuffer = inputBuffer;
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

  // Wire the interaction system for door/light-switch interaction.
  const interactionSystem = new InteractionSystem(onTargetChange);
  root.addChild(interactionSystem);
  character.interactionSystem = interactionSystem;

  // Add a door node the player can interact with.
  const door = new DoorNode("Door", {
    description: "Open the wooden door",
    collision: collision,
    halfWidth: 1,
    halfDepth: 0.5,
    color: 0x8b4513,
  });
  door.position.set(2, 0, -5);
  root.addChild(door);

  // Add a light-switch node the player can interact with.
  const switchLight = new LightNode("SwitchLight", {
    kind: "point",
    color: 0xffffaa,
    intensity: 2.0,
    distance: 8,
    decay: 2,
  });
  switchLight.position.set(-5, 2, 2);
  root.addChild(switchLight);

  const lightSwitch = new LightSwitchNode("LightSwitch", {
    description: "Toggle the lights",
    light: switchLight,
    color: 0x333333,
  });
  lightSwitch.position.set(-5, 0, 2);
  root.addChild(lightSwitch);

  // --- Objective System ---
  const objectiveManager = new ObjectiveManager(
    createNightOneTaskDefinitions(),
    onObjectiveChange,
  );
  root.addChild(objectiveManager);

  // Fuel Pump 1 (task: night1-fuel-pump-1, target: pump-1)
  const pump1 = new FuelPumpNode("Pump1", {
    description: "Fuel pump",
    taskId: "night1-fuel-pump-1",
    targetId: "pump-1",
    objectiveManager,
    color: 0xcc3333,
  });
  pump1.position.set(3, 0, 3);
  root.addChild(pump1);
  // Pump collision (static)
  collision.addBox(3, 3, 1.2, 1.2);
  // Static greybox driver capsule at pump 1
  const driver1 = MeshNode.capsule(DRIVER_CAPSULE_RADIUS, DRIVER_CAPSULE_HEIGHT, 4, 12, 0x444444, {
    castShadow: true,
    receiveShadow: true,
  });
  driver1.position.set(3, DRIVER_CAPSULE_HEIGHT / 2, 4.5);
  driver1.name = "Driver1";
  root.addChild(driver1);
  collision.addBox(3, 4.5, DRIVER_CAPSULE_RADIUS * 2, DRIVER_CAPSULE_RADIUS * 2);

  // Fuel Pump 2 (task: night1-fuel-pump-2, target: pump-2)
  const pump2 = new FuelPumpNode("Pump2", {
    description: "Fuel pump",
    taskId: "night1-fuel-pump-2",
    targetId: "pump-2",
    objectiveManager,
    color: 0xcc3333,
  });
  pump2.position.set(5, 0, 3);
  root.addChild(pump2);
  collision.addBox(5, 3, 1.2, 1.2);
  // Static greybox driver capsule at pump 2
  const driver2 = MeshNode.capsule(DRIVER_CAPSULE_RADIUS, DRIVER_CAPSULE_HEIGHT, 4, 12, 0x444444, {
    castShadow: true,
    receiveShadow: true,
  });
  driver2.position.set(5, DRIVER_CAPSULE_HEIGHT / 2, 4.5);
  driver2.name = "Driver2";
  root.addChild(driver2);
  collision.addBox(5, 4.5, DRIVER_CAPSULE_RADIUS * 2, DRIVER_CAPSULE_RADIUS * 2);

  // Shelf 1 (task: night1-arrange-shelf-1, target: shelf-1)
  const shelf1 = new ShelfNode("Shelf1", {
    description: "Store shelf",
    taskId: "night1-arrange-shelf-1",
    targetId: "shelf-1",
    objectiveManager,
    itemCount: 3,
    color: 0x8a6d4b,
  });
  shelf1.position.set(-5, 0, -3);
  root.addChild(shelf1);
  // Shelf collision
  collision.addBox(-5, -3, 2.5, 1.0);

  // --- GLTF Model Test ---
  // Create a simple GLTF programmatically for testing ModelNode
  const testGltfScene = new THREE.Group();
  testGltfScene.name = "TestModel";

  const testMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.5, 1.5, 8),
    new THREE.MeshStandardMaterial({ color: 0xff6600, roughness: 0.5, metalness: 0.1 }),
  );
  testMesh.name = "TestCone";
  testMesh.castShadow = true;
  testMesh.receiveShadow = true;
  testMesh.position.y = 0.75;
  testGltfScene.add(testMesh);

  const testGltf = {
    scene: testGltfScene,
    scenes: [testGltfScene],
    cameras: [],
    animations: [],
    asset: { version: "2.0", generator: "TestLevel" },
    parser: null as any,
    userData: {},
  };

  const testModelResult = {
    scene: testGltfScene,
    animations: [],
    gltf: testGltf,
    url: "generated://test-model",
  };

  const testModel = new ModelNode("TestGLTFModel", testModelResult, {
    ownsResources: true,
    castShadow: true,
    receiveShadow: true,
    resourceTracker: tree.resourceTracker,
  });
  testModel.position.set(6, 0, 0);
  testModel.rotation.y = Math.PI / 4;
  root.addChild(testModel);
  // Collision is an explicit XZ box, independent of the visual cone geometry
  // inside the ModelNode (ModelNode never derives collision from its meshes).
  collision.addBox(6, 0, 1.5, 1.5);

  // --- Animated GLTF Model Test ---
  // Create an animated GLTF programmatically (rotating cube)
  const animatedGltfScene = new THREE.Group();
  animatedGltfScene.name = "AnimatedModel";

  const animatedMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x66ff66, roughness: 0.3, metalness: 0.2 }),
  );
  animatedMesh.name = "AnimatedCube";
  animatedMesh.castShadow = true;
  animatedMesh.receiveShadow = true;
  animatedMesh.position.y = 0.5;
  animatedGltfScene.add(animatedMesh);

  // Create a simple rotation animation (360 degrees over 4 seconds)
  const times = [0, 4];
  const values = [0, 0, 0, 0, 0, Math.PI * 2, 0, 0];
  const track = new THREE.NumberKeyframeTrack(
    "AnimatedCube.rotation[y]",
    times,
    values
  );
  const clip = new THREE.AnimationClip("RotateY", 4, [track]);
  clip.name = "RotateY";

  const animatedGltf = {
    scene: animatedGltfScene,
    scenes: [animatedGltfScene],
    cameras: [],
    animations: [clip],
    asset: { version: "2.0", generator: "TestLevel" },
    parser: null as any,
    userData: {},
  };

  const animatedModelResult = {
    scene: animatedGltfScene,
    animations: [clip],
    gltf: animatedGltf,
    url: "generated://animated-model",
  };

  const animatedModel = new ModelNode("AnimatedGLTFModel", animatedModelResult, {
    ownsResources: true,
    castShadow: true,
    receiveShadow: true,
    resourceTracker: tree.resourceTracker,
  });
  animatedModel.position.set(-6, 0, 0);
  root.addChild(animatedModel);
  // Start the rotation animation automatically
  animatedModel.playAnimation("RotateY", true);
  // Collision box for the animated cube
  collision.addBox(-6, 0, 1.5, 1.5);

  // Wire objective manager into character for interaction delegation
  character.interactionSystem = interactionSystem;
}