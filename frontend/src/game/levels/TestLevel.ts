import * as THREE from "three";
import { SceneTree } from "../core/SceneTree";
import { CollisionWorld } from "../collision/CollisionWorld";
import { CollisionLayer } from "../collision/CollisionLayers";
import { CameraNode } from "../nodes/CameraNode";
import { Character } from "../nodes/Character";
import { FollowTarget } from "../nodes/FollowTarget";
import { LightNode } from "../nodes/LightNode";
import { MeshNode } from "../nodes/MeshNode";
import { Skybox } from "../nodes/Skybox";
import { InteractionSystem } from "../nodes/InteractionSystem";
import { DoorNode } from "../nodes/DoorNode";
import { LightSwitchNode } from "../nodes/LightSwitchNode";
import { ObjectiveManager } from "../nodes/ObjectiveManager";
import { FuelPumpNode } from "../nodes/FuelPumpNode";
import { ShelfNode } from "../nodes/ShelfNode";
import { GasStationNode } from "../nodes/GasStationNode";
import { InputMapper, InputBuffer } from "../input";
import { createNightOneTaskDefinitions } from "../objectives/objectiveTracker";

/** First-person eye height above the character origin. */
const EYE_HEIGHT = 1.75;
const PLAYER_RADIUS = 0.35;

/** Static greybox driver capsule at fuel pumps. */
const DRIVER_CAPSULE_HEIGHT = 1.8;
const DRIVER_CAPSULE_RADIUS = 0.35;

/**
 * Builds the Night 1 level using the real gas station asset.
 * The asset provides visual environment; gameplay collision and interactables
 * are added explicitly to match the asset's structure.
 *
 * Asset coordinates (meters, Y-up, origin at scene root):
 * - Store building (6twelve): center ~ (3.5, 1.8, -19.9), spans x[-2.6,11] z[-29,-14]
 * - Canopy: center ~ (5.7, 7.1, 3.9), spans x[-5,16.5] z[-4.5,12.2]
 * - Main door (Door): at (8.85, 1.27, -24.57), size ~1.8m wide x 2.5m tall
 * - Side door (Door_03): at (5.72, 1.37, -14.29), size ~1.8m wide x 2.5m tall
 * - Fuel pumps: four at (±1.18, 1.5, 1.21) and (±1.18, 1.5, 6.64) and (12.84, 1.5, 1.21) and (12.84, 1.5, 6.64)
 * - Shelves: rows at x≈1.5 and x≈4.0, z from -14.7 to -24.3
 * - Counter/Desk: at (7.1, 0.77, -25.15)
 * - Ground: at y=0 (AsphaltDamaged, Sidewalk, Road)
 *
 * @param onTargetChange called when the current interaction target description changes
 * @param onObjectiveChange called when the objective snapshot changes
 */
export function buildTestLevel(
  tree: SceneTree,
  onTargetChange: (description: string | null) => void = () => {},
  onObjectiveChange: (snapshot: import("../objectives/objectiveTracker").ObjectiveSnapshot) => void = () => {},
): void {
  const root = tree.root;

  // Sky and atmosphere
  root.addChild(
    new Skybox("Sky", {
      kind: "gradient",
      top: 0x1a1714,
      bottom: 0x3a2e22,
    }),
  );

  // PS1-horror atmosphere: dark, foggy night.
  tree.scene.fog = new THREE.Fog(0x0b0908, 8, 45);
  tree.scene.background = new THREE.Color(0x050607);

  const ambient = new LightNode("Ambient", {
    kind: "ambient",
    color: 0x7a6a58,
    intensity: 0.18,
  });
  root.addChild(ambient);

  const sun = new LightNode("Sun", {
    kind: "directional",
    color: 0x8fa3b8,
    intensity: 0.25,
    castShadow: true,
    shadowMapSize: 1024,
    shadowCameraSize: 24,
  });
  // Position sun to light the forecourt and store front
  sun.position.set(10, 15, -5);
  if (sun.light instanceof THREE.DirectionalLight) {
    sun.light.target.position.set(5, 0, -10);
  }
  root.addChild(sun);

  // Warm forecourt practical light (amber sodium feel) - under canopy
  const forecourtLamp = new LightNode("ForecourtLamp", {
    kind: "point",
    color: 0xffb35c,
    intensity: 18,
    distance: 30,
    decay: 2,
    castShadow: true,
    shadowMapSize: 512,
  });
  forecourtLamp.position.set(5, 5, 2);
  root.addChild(forecourtLamp);

  // Additional lamp near store entrance
  const entranceLamp = new LightNode("EntranceLamp", {
    kind: "point",
    color: 0xffaa44,
    intensity: 12,
    distance: 20,
    decay: 2,
    castShadow: true,
    shadowMapSize: 512,
  });
  entranceLamp.position.set(8, 4, -20);
  root.addChild(entranceLamp);

  // Load the real gas station asset (visual only - no gameplay collision from mesh)
  const gasStation = new GasStationNode("GasStationEnvironment", {
    applyPs1Treatment: true,
    position: [0, 0, 0],
    rotationY: 0,
    scale: 1,
  });
  root.addChild(gasStation);

  // Static XZ collision world for player movement
  const collision = new CollisionWorld();

  // ============================================================
  // COLLISION: Building structure (based on asset bounds)
  // ============================================================

  // Store building walls (6twelve bounds: x[-2.6,11] z[-29.2,-13.6], floor at y≈0.12)
  // North wall (back of store)
  collision.addBox(4.2, -21.4, 13.6, 0.6, CollisionLayer.World);
  // South wall (front of store, with door openings)
  collision.addBox(4.2, -14.2, 2.0, 0.6, CollisionLayer.World);  // left of main door
  collision.addBox(10.5, -14.2, 1.0, 0.6, CollisionLayer.World); // right of main door
  // West wall
  collision.addBox(-2.6, -21.4, 0.6, 15.6, CollisionLayer.World);
  // East wall
  collision.addBox(11.0, -21.4, 0.6, 15.6, CollisionLayer.World);

  // Canopy pillars (four corners, approx from asset)
  // Pillar at (-0.97, 0.53, -1.01) - near store corner
  collision.addBox(-1.0, -1.0, 1.0, 1.0, CollisionLayer.World);
  // Pillar at (13.05, 3.55, 3.87) - far corner
  collision.addBox(13.0, 3.9, 1.0, 1.0, CollisionLayer.World);
  // Two more canopy pillars (estimated from canopy bounds x[-5,16.5] z[-4.5,12.2])
  collision.addBox(-5.0, -4.5, 1.0, 1.0, CollisionLayer.World);
  collision.addBox(16.5, 12.2, 1.0, 1.0, CollisionLayer.World);

  // Pump island collision (around the four pumps)
  // Pump group 1: (-1.18, 1.21) and (-1.18, 6.64)
  collision.addBox(-1.2, 3.9, 2.5, 6.0, CollisionLayer.World);
  // Pump group 2: (12.84, 1.21) and (12.84, 6.64)
  collision.addBox(12.8, 3.9, 2.5, 6.0, CollisionLayer.World);

  // Store interior boundaries (prevent player from walking through shelves/counter)
  // Counter area at z≈-25
  collision.addBox(7.1, -25.2, 2.0, 1.0, CollisionLayer.World);
  // Shelf rows (two rows at x≈1.5 and x≈4.0, spanning z -14.7 to -24.3)
  collision.addBox(1.5, -19.5, 2.5, 9.6, CollisionLayer.World);  // left shelf row
  collision.addBox(4.0, -19.5, 2.5, 9.6, CollisionLayer.World);  // right shelf row

  // Perimeter bounds (keep player in playable area)
  // Large box around the whole station area
  collision.addBox(5.5, -10, 30, 2.0, CollisionLayer.World);   // North far boundary
  collision.addBox(5.5, 20, 30, 2.0, CollisionLayer.World);    // South far boundary
  collision.addBox(-20, 5, 2.0, 30, CollisionLayer.World);     // West far boundary
  collision.addBox(30, 5, 2.0, 30, CollisionLayer.World);      // East far boundary

  // ============================================================
  // INPUT & CHARACTER
  // ============================================================

  const inputMapper = new InputMapper();
  const inputBuffer = new InputBuffer();
  tree.registerInputBuffer(inputBuffer);

  // Player spawns near the store entrance, facing the door
  const character = new Character("Player", {
    speed: 5,
    sprintMultiplier: 1.6,
    color: 0x4cc9f0,
    radius: PLAYER_RADIUS,
  });
  character.collision = collision;
  character.inputMapper = inputMapper;
  character.inputBuffer = inputBuffer;
  character.position.set(8, 0, -20); // Near main entrance, facing store
  root.addChild(character);

  const camera = new CameraNode("FollowCamera", { fov: 60, near: 0.1, far: 200 });
  character.headingSource = () => camera.heading;
  camera.addChild(
    new FollowTarget("FollowTarget", character, {
      offset: new THREE.Vector3(0, EYE_HEIGHT, 0),
      snap: true,
      lookAtTarget: null,
    }),
  );
  root.addChild(camera);
  camera.makeCurrent();

  // ============================================================
  // INTERACTION SYSTEM
  // ============================================================

  const interactionSystem = new InteractionSystem(onTargetChange, { maxRange: 3 });
  interactionSystem.setCollisionWorld(collision);
  root.addChild(interactionSystem);
  character.interactionSystem = interactionSystem;

  // ============================================================
  // DOORS (using real asset door positions)
  // ============================================================

  // Main entrance door (Door at 8.85, -24.57)
  const mainDoor = new DoorNode("MainDoor", {
    description: "Open the station door",
    collision: collision,
    halfWidth: 0.9,  // ~1.8m wide
    halfDepth: 0.25,
    color: 0x8b4513,
  });
  mainDoor.position.set(8.85, 0, -24.57);
  root.addChild(mainDoor);

  // Side/back door (Door_03 at 5.72, -14.29)
  const sideDoor = new DoorNode("SideDoor", {
    description: "Open the side door",
    collision: collision,
    halfWidth: 0.9,
    halfDepth: 0.25,
    color: 0x8b4513,
  });
  sideDoor.position.set(5.72, 0, -14.29);
  root.addChild(sideDoor);

  // ============================================================
  // LIGHT SWITCH (interior, near counter)
  // ============================================================

  const switchLight = new LightNode("SwitchLight", {
    kind: "point",
    color: 0xffffaa,
    intensity: 3.0,
    distance: 12,
    decay: 2,
  });
  switchLight.position.set(7, 2, -24);
  root.addChild(switchLight);

  const lightSwitch = new LightSwitchNode("LightSwitch", {
    description: "Toggle interior lights",
    light: switchLight,
    color: 0x333333,
  });
  lightSwitch.position.set(7, 0, -24);
  root.addChild(lightSwitch);

  // ============================================================
  // OBJECTIVE SYSTEM
  // ============================================================

  const objectiveManager = new ObjectiveManager(
    createNightOneTaskDefinitions(),
    onObjectiveChange,
  );
  root.addChild(objectiveManager);

  // ============================================================
  // FUEL PUMPS (four pumps matching asset positions)
  // ============================================================

  // Pump 1: left island, front (-1.18, 1.21)
  const pump1 = new FuelPumpNode("Pump1", {
    description: "Fuel pump 1",
    taskId: "night1-fuel-pump-1",
    targetId: "pump-1",
    objectiveManager,
    color: 0xcc3333,
  });
  pump1.position.set(-1.18, 0, 1.21);
  root.addChild(pump1);
  const pump1Handle = collision.addBox(-1.18, 1.21, 1.2, 1.2);
  pump1.registerCollisionHandle(pump1Handle);

  const driver1 = MeshNode.capsule(DRIVER_CAPSULE_RADIUS, DRIVER_CAPSULE_HEIGHT, 4, 12, 0x444444, {
    castShadow: true,
    receiveShadow: true,
  });
  driver1.position.set(-1.18, DRIVER_CAPSULE_HEIGHT / 2, 2.7);
  driver1.name = "Driver1";
  root.addChild(driver1);
  collision.addBox(-1.18, 2.7, DRIVER_CAPSULE_RADIUS * 2, DRIVER_CAPSULE_RADIUS * 2, CollisionLayer.World);

  // Pump 2: left island, back (-1.18, 6.64)
  const pump2 = new FuelPumpNode("Pump2", {
    description: "Fuel pump 2",
    taskId: "night1-fuel-pump-2",
    targetId: "pump-2",
    objectiveManager,
    color: 0xcc3333,
  });
  pump2.position.set(-1.18, 0, 6.64);
  root.addChild(pump2);
  const pump2Handle = collision.addBox(-1.18, 6.64, 1.2, 1.2);
  pump2.registerCollisionHandle(pump2Handle);

  const driver2 = MeshNode.capsule(DRIVER_CAPSULE_RADIUS, DRIVER_CAPSULE_HEIGHT, 4, 12, 0x444444, {
    castShadow: true,
    receiveShadow: true,
  });
  driver2.position.set(-1.18, DRIVER_CAPSULE_HEIGHT / 2, 8.1);
  driver2.name = "Driver2";
  root.addChild(driver2);
  collision.addBox(-1.18, 8.1, DRIVER_CAPSULE_RADIUS * 2, DRIVER_CAPSULE_RADIUS * 2, CollisionLayer.World);

  // Pump 3: right island, front (12.84, 1.21)
  const pump3 = new FuelPumpNode("Pump3", {
    description: "Fuel pump 3",
    taskId: "night1-fuel-pump-3",
    targetId: "pump-3",
    objectiveManager,
    color: 0xcc3333,
  });
  pump3.position.set(12.84, 0, 1.21);
  root.addChild(pump3);
  const pump3Handle = collision.addBox(12.84, 1.21, 1.2, 1.2);
  pump3.registerCollisionHandle(pump3Handle);

  const driver3 = MeshNode.capsule(DRIVER_CAPSULE_RADIUS, DRIVER_CAPSULE_HEIGHT, 4, 12, 0x444444, {
    castShadow: true,
    receiveShadow: true,
  });
  driver3.position.set(12.84, DRIVER_CAPSULE_HEIGHT / 2, 2.7);
  driver3.name = "Driver3";
  root.addChild(driver3);
  collision.addBox(12.84, 2.7, DRIVER_CAPSULE_RADIUS * 2, DRIVER_CAPSULE_RADIUS * 2, CollisionLayer.World);

  // Pump 4: right island, back (12.84, 6.64)
  const pump4 = new FuelPumpNode("Pump4", {
    description: "Fuel pump 4",
    taskId: "night1-fuel-pump-4",
    targetId: "pump-4",
    objectiveManager,
    color: 0xcc3333,
  });
  pump4.position.set(12.84, 0, 6.64);
  root.addChild(pump4);
  const pump4Handle = collision.addBox(12.84, 6.64, 1.2, 1.2);
  pump4.registerCollisionHandle(pump4Handle);

  const driver4 = MeshNode.capsule(DRIVER_CAPSULE_RADIUS, DRIVER_CAPSULE_HEIGHT, 4, 12, 0x444444, {
    castShadow: true,
    receiveShadow: true,
  });
  driver4.position.set(12.84, DRIVER_CAPSULE_HEIGHT / 2, 8.1);
  driver4.name = "Driver4";
  root.addChild(driver4);
  collision.addBox(12.84, 8.1, DRIVER_CAPSULE_RADIUS * 2, DRIVER_CAPSULE_RADIUS * 2, CollisionLayer.World);

  // ============================================================
  // SHELVES (inside store, matching asset shelf positions)
  // ============================================================

  // Shelf row 1: left side (x≈1.5), spans z -14.7 to -24.3
  // Place three shelf units along this row
  const shelf1 = new ShelfNode("Shelf1", {
    description: "Store shelf",
    taskId: "night1-arrange-shelf-1",
    targetId: "shelf-1",
    objectiveManager,
    itemCount: 3,
    color: 0x8a6d4b,
  });
  shelf1.position.set(1.5, 0, -17.0);
  root.addChild(shelf1);
  const shelf1Handle = collision.addBox(1.5, -17.0, 2.5, 2.0);
  shelf1.registerCollisionHandle(shelf1Handle);

  const shelf2 = new ShelfNode("Shelf2", {
    description: "Store shelf",
    taskId: "night1-arrange-shelf-2",
    targetId: "shelf-2",
    objectiveManager,
    itemCount: 3,
    color: 0x8a6d4b,
  });
  shelf2.position.set(1.5, 0, -20.5);
  root.addChild(shelf2);
  const shelf2Handle = collision.addBox(1.5, -20.5, 2.5, 2.0);
  shelf2.registerCollisionHandle(shelf2Handle);

  // Shelf row 2: right side (x≈4.0), spans z -14.7 to -24.3
  const shelf3 = new ShelfNode("Shelf3", {
    description: "Store shelf",
    taskId: "night1-arrange-shelf-3",
    targetId: "shelf-3",
    objectiveManager,
    itemCount: 3,
    color: 0x8a6d4b,
  });
  shelf3.position.set(4.0, 0, -17.0);
  root.addChild(shelf3);
  const shelf3Handle = collision.addBox(4.0, -17.0, 2.5, 2.0);
  shelf3.registerCollisionHandle(shelf3Handle);

  const shelf4 = new ShelfNode("Shelf4", {
    description: "Store shelf",
    taskId: "night1-arrange-shelf-4",
    targetId: "shelf-4",
    objectiveManager,
    itemCount: 3,
    color: 0x8a6d4b,
  });
  shelf4.position.set(4.0, 0, -20.5);
  root.addChild(shelf4);
  const shelf4Handle = collision.addBox(4.0, -20.5, 2.5, 2.0);
  shelf4.registerCollisionHandle(shelf4Handle);

  // Counter shelf (near desk at z≈-25)
  const counterShelf = new ShelfNode("CounterShelf", {
    description: "Counter display",
    taskId: "night1-arrange-counter",
    targetId: "counter-1",
    objectiveManager,
    itemCount: 2,
    color: 0x8a6d4b,
  });
  counterShelf.position.set(7.1, 0, -24.5);
  root.addChild(counterShelf);
  const counterHandle = collision.addBox(7.1, -24.5, 1.5, 1.0);
  counterShelf.registerCollisionHandle(counterHandle);

  // Wire objective manager into character for interaction delegation
  character.interactionSystem = interactionSystem;
}