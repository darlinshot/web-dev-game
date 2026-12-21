import * as THREE from "three";
import { World } from "../core/World.ts";
import { StaticBoxCollider } from "../nodes/ColliderNodes.ts";
import { CameraNode } from "../nodes/CameraNode.ts";
import { CharacterController } from "../nodes/CharacterController.ts";
import { PlayerInputBridge } from "../nodes/PlayerInputBridge.ts";
import { LightNode } from "../nodes/LightNode.ts";
import { MeshNode } from "../nodes/MeshNode.ts";
import { Skybox } from "../nodes/Skybox.ts";
import { InteractionSystem } from "../nodes/InteractionSystem.ts";
import { DoorNode } from "../nodes/DoorNode.ts";
import { LightSwitchNode } from "../nodes/LightSwitchNode.ts";
import { ObjectiveManager } from "../nodes/ObjectiveManager.ts";
import { FuelPumpNode } from "../nodes/FuelPumpNode.ts";
import { ShelfNode } from "../nodes/ShelfNode.ts";
import { GasStationNode } from "../nodes/GasStationNode.ts";
import { MoonNode } from "../nodes/MoonNode.ts";
import { MonsterShowcase } from "../nodes/MonsterShowcase.ts";
import { InputBuffer } from "../input/index.ts";
import { createNightOneTaskDefinitions } from "../objectives/objectiveTracker.ts";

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
 * Asset coordinates (meters, Y-up, origin at scene root, verified from GLB):
 * - Store building (6twelve): center ~ (3.55, 1.85, -19.89), spans x[-2.6, 11.0] z[-29.2, -13.6]
 * - Canopy: center ~ (5.71, 7.06, 3.87), spans x[-5.1, 16.6] z[-4.5, 12.2]
 * - Main door (Door): at (8.85, 1.27, -24.57), size ~1.8m wide x 2.5m tall
 * - Side door (Door_03): at (5.72, 1.37, -14.29), size ~1.8m wide x 2.5m tall
 * - Fuel pumps: four at (-1.18, 1.51, 1.21), (-1.18, 1.51, 6.64), (12.84, 1.51, 1.21), (12.84, 1.51, 6.64)
 * - Shelves: two rows at x≈1.54 and x≈4.05, z from -14.68 to -24.29 (8 units each row)
 * - Counter/Desk: at (7.11, 0.77, -25.15), spans x[6.4, 7.8] z[-25.5, -24.8]
 * - Ground: at y=0 (AsphaltDamaged, Sidewalk, Road)
 *
 * @param onTargetChange called when the current interaction target description changes
 * @param onObjectiveChange called when the objective snapshot changes
 */
export function buildTestLevel(
  world: World,
  onTargetChange: (description: string | null) => void = () => {},
  onObjectiveChange: (snapshot: import("../objectives/objectiveTracker.ts").ObjectiveSnapshot) => void = () => {},
): void {
  const root = world;

  /** Add an invisible fixed Rapier cuboid with an XZ footprint. */
  let staticCounter = 0;
  const addStaticBox = (
    x: number,
    z: number,
    width: number,
    depth: number,
    height: number = 3,
  ): StaticBoxCollider => {
    staticCounter += 1;
    const collider = new StaticBoxCollider(`StaticBox${staticCounter}`, [width, height, depth]);
    collider.position.set(x, height / 2, z);
    root.addChild(collider);
    return collider;
  };

  // Sky and atmosphere - darker blue-black night with subtle moonlit gradient
  root.addChild(
    new Skybox("Sky", {
      kind: "gradient",
      top: 0x04040a,
      bottom: 0x0f0d12,
    }),
  );

  // PS1-horror atmosphere: dark, foggy night. Restrained fog for gameplay visibility.
  // Fog color slightly bluish to harmonize with moonlight
  world.scene.fog = new THREE.Fog(0x06060c, 15, 70);
  world.scene.background = new THREE.Color(0x020204);

  // Very subtle ambient - just enough to keep deep shadows from being pure black
  const ambient = new LightNode("Ambient", {
    kind: "ambient",
    color: 0x3a3530,
    intensity: 0.08,
  });
  root.addChild(ambient);

  // Add visible moon in the sky
  const moonNode = new MoonNode("Moon", {
    position: new THREE.Vector3(-25, 45, -60),
    size: 6,
    haloSize: 1.5,
    moonColor: 0xf5e8d0,
    haloColor: 0x8a88a8,
  });
  root.addChild(moonNode);

  // Moonlight directional - cool blue-gray, illuminates forecourt and monster
  const moon = new LightNode("Moonlight", {
    kind: "directional",
    color: 0x8a9ab8,
    intensity: 0.22,
    castShadow: true,
    shadowMapSize: 2048,
    shadowCameraSize: 40,
  });
  // Moon position: from the moon node direction, high angle
  // Moon at (-25, 45, -60), shining toward forecourt center (~4, 0, -5)
  moon.position.set(-25, 45, -60);
  if (moon.light instanceof THREE.DirectionalLight) {
    moon.light.target.position.set(4, 0, -5);
    moon.light.shadow.camera.near = 0.5;
    moon.light.shadow.camera.far = 100;
    moon.light.shadow.camera.left = -25;
    moon.light.shadow.camera.right = 25;
    moon.light.shadow.camera.top = 25;
    moon.light.shadow.camera.bottom = -25;
    moon.light.shadow.normalBias = 0.02;
    moon.light.shadow.bias = -0.0005;
  }
  root.addChild(moon);

  // Main forecourt sodium lamp - warm, focused, under canopy
  const forecourtLamp = new LightNode("ForecourtLamp", {
    kind: "point",
    color: 0xff9933,
    intensity: 22,
    distance: 28,
    decay: 2,
    castShadow: true,
    shadowMapSize: 512,
  });
  forecourtLamp.position.set(5.5, 5.2, 1.5);
  root.addChild(forecourtLamp);

  // Store entrance glow - amber fluorescent
  const entranceLamp = new LightNode("EntranceLamp", {
    kind: "point",
    color: 0xff8822,
    intensity: 14,
    distance: 18,
    decay: 2,
    castShadow: true,
    shadowMapSize: 512,
  });
  entranceLamp.position.set(8.5, 4.2, -20.5);
  root.addChild(entranceLamp);

  // Side door accent - dimmer, warmer
  const sideDoorLamp = new LightNode("SideDoorLamp", {
    kind: "point",
    color: 0xcc6611,
    intensity: 8,
    distance: 12,
    decay: 2,
    castShadow: false,
  });
  sideDoorLamp.position.set(5.5, 3.5, -14.5);
  root.addChild(sideDoorLamp);

  // Pump island accent lights - subtle amber pools
  const pumpLamp1 = new LightNode("PumpLamp1", {
    kind: "point",
    color: 0xcc8822,
    intensity: 6,
    distance: 10,
    decay: 2,
    castShadow: false,
  });
  pumpLamp1.position.set(-1.2, 3.2, 3.5);
  root.addChild(pumpLamp1);

  const pumpLamp2 = new LightNode("PumpLamp2", {
    kind: "point",
    color: 0xcc8822,
    intensity: 6,
    distance: 10,
    decay: 2,
    castShadow: false,
  });
  pumpLamp2.position.set(-1.2, 3.2, 4.8);
  root.addChild(pumpLamp2);

  const pumpLamp3 = new LightNode("PumpLamp3", {
    kind: "point",
    color: 0xcc8822,
    intensity: 6,
    distance: 10,
    decay: 2,
    castShadow: false,
  });
  pumpLamp3.position.set(12.8, 3.2, 3.5);
  root.addChild(pumpLamp3);

  const pumpLamp4 = new LightNode("PumpLamp4", {
    kind: "point",
    color: 0xcc8822,
    intensity: 6,
    distance: 10,
    decay: 2,
    castShadow: false,
  });
  pumpLamp4.position.set(12.8, 3.2, 4.8);
  root.addChild(pumpLamp4);

  // Interior store light - visible through windows/door
  const interiorLamp = new LightNode("InteriorLamp", {
    kind: "point",
    color: 0xffaa55,
    intensity: 10,
    distance: 15,
    decay: 2,
    castShadow: false,
  });
  interiorLamp.position.set(4.5, 2.8, -20);
  root.addChild(interiorLamp);

  // Load the real gas station asset (visual only - no gameplay collision from mesh)
  const gasStation = new GasStationNode("GasStationEnvironment", {
    applyPs1Treatment: true,
    position: [0, 0, 0],
    rotationY: 0,
    scale: 1,
  });
  root.addChild(gasStation);

  // Ground plane at y=0, matching the visual ground. A thin collider keeps the
  // player standing on the visual floor instead of resting on its top surface
  // 1 m above it.
  const ground = new StaticBoxCollider("Ground", [80, 0.04, 80]);
  ground.position.set(5.5, 0, -5);
  root.addChild(ground);

  // ============================================================
  // COLLISION: Building structure (matching actual GLB bounds)
  // ============================================================

  // Store building (6twelve) walls - spans x[-2.6, 11.0] z[-29.2, -13.6], floor at y≈0.12
  // North wall (back of store, solid) - at z ≈ -29.2
  addStaticBox(4.2, -29.2, 13.6, 0.6);
  // South wall (front of store) - z = -13.6.
  // GLB: Door_03 (front entrance, Frame_01) opening at south wall is x[5.677, 6.706].
  // Leave a gap for that opening only; keep wall solid elsewhere.
  addStaticBox(1.539, -13.6, 8.277, 0.4); // left section: x[-2.6, 5.677]
  addStaticBox(8.853, -13.6, 4.294, 0.4); // right section: x[6.706, 11.0]
  // West wall (left side) - x = -2.6, z from -29.2 to -13.6
  addStaticBox(-2.6, -21.4, 0.6, 15.6);
  // East wall (right side) - x = 11.0, z from -29.2 to -13.6
  addStaticBox(11.0, -21.4, 0.6, 15.6);

  // Canopy pillars (from asset: at (-0.97, -1.01) and (13.05, 3.87), plus two more at canopy corners)
  addStaticBox(-1.0, -1.0, 1.0, 1.0);
  addStaticBox(13.0, 3.9, 1.0, 1.0);
  addStaticBox(-5.0, -4.5, 1.0, 1.0);
  addStaticBox(16.5, 12.2, 1.0, 1.0);

  // Pump island collision (around the four pumps)
  addStaticBox(-1.2, 3.9, 2.5, 6.0);  // left island
  addStaticBox(12.8, 3.9, 2.5, 6.0);  // right island

  // Store interior collision - ONLY physical obstacles, not walkways
  // Desk (back counter, GLB Desk_Metal_0): x[6.424,7.806] z[-25.531,-24.772] is handled
  // by CounterShelf's registered collision handle below (matches visual bounds).
  //
  // Large management/cashier counter (GLB Management_Plaster_0/Marble_0):
  // world bounds x[7.582,8.495] z[-18.815,-14.400] (size 0.913 x 4.415).
  // This is a solid physical counter body on the east side of the store interior.
  addStaticBox(8.039, -16.607, 0.913, 4.415);

  // Individual shelf collision boxes (each shelf unit ~2.4m wide x 0.63m deep)
  // Row 1 (left): x≈1.54, z centers at -14.68, -17.85, -17.44, -21.06, -20.66, -24.29
  addStaticBox(1.54, -14.68, 2.4, 0.63);
  addStaticBox(1.54, -17.65, 2.4, 0.63); // avg of -17.85/-17.44
  addStaticBox(1.54, -20.86, 2.4, 0.63); // avg of -21.06/-20.66
  addStaticBox(1.54, -24.29, 2.4, 0.63);

  // Row 2 (right): x≈4.05, z centers at -14.68, -17.85, -17.44, -21.06, -20.66, -24.29
  addStaticBox(4.05, -14.68, 2.4, 0.63);
  addStaticBox(4.05, -17.65, 2.4, 0.63);
  addStaticBox(4.05, -20.86, 2.4, 0.63);
  addStaticBox(4.05, -24.29, 2.4, 0.63);

  // Additional shelf units on left row at x≈1.65
  addStaticBox(1.65, -17.85, 2.4, 0.63);
  addStaticBox(1.65, -17.44, 2.4, 0.63);
  addStaticBox(1.65, -21.06, 2.4, 0.63);
  addStaticBox(1.65, -20.66, 2.4, 0.63);
  addStaticBox(1.65, -24.29, 2.4, 0.63);

  // Perimeter bounds (keep player in playable area) - generous but not infinite
  addStaticBox(5.5, -35, 40, 2.0);   // North boundary
  addStaticBox(5.5, 25, 40, 2.0);    // South boundary
  addStaticBox(-25, -5, 2.0, 40);    // West boundary
  addStaticBox(35, -5, 2.0, 40);     // East boundary

  // ============================================================
  // INPUT & CHARACTER
  // ============================================================

  const inputBuffer = new InputBuffer();
  world.registerInputBuffer(inputBuffer);

  const camera = new CameraNode("FollowCamera", { fov: 60, near: 0.1, far: 200, initialYaw: Math.PI });
  root.addChild(camera);
  camera.makeCurrent();

  // Player spawns near the store entrance, facing the main door
  const character = new CharacterController("Player", {
    input: world.input,
    headingSource: () => camera.heading,
    camera: camera,
    eyeHeight: EYE_HEIGHT,
    moveSpeed: 5,
    sprintMultiplier: 1.6,
    radius: PLAYER_RADIUS,
  });
  character.position.set(8.5, 0, -22); // Between side door and main door, facing store
  root.addChild(character);

  // ============================================================
  // INTERACTION SYSTEM
  // ============================================================

  const interactionSystem = new InteractionSystem(onTargetChange, {
    maxRange: 3,
    // The camera sits inside the player capsule; exclude it so interaction
    // raycasts reach doors, pumps, shelves and other interactables.
    excludedCollider: character.rapierCollider,
  });
  root.addChild(interactionSystem);
  root.addChild(new PlayerInputBridge(world.input, inputBuffer, interactionSystem, () => world.time.elapsed));

  // ============================================================
  // DOORS (using real asset door positions)
  // ============================================================

  // Main entrance door (Door at 8.85, -24.57) - on the front/side of store
  // Visual door (Door_Door_0): x[7.94, 8.87] (width 0.93m, center 8.405), z[-24.60, -24.55]
  // Door frame (Frame_02_Metal_01_0 at node 63): x[7.90, 8.91], z[-24.63, -24.52], y[0.12, 2.67]
  const mainDoor = new DoorNode("MainDoor", {
    description: "Open the station door",
    halfWidth: 0.465,  // visual door width 0.93m -> halfWidth 0.465
    halfDepth: 0.025,  // visual door depth 0.05m -> halfDepth 0.025
    color: 0x8b4513,
  });
  // Visual door center: (8.405, 1.27, -24.57) - corrected from GLB data
  mainDoor.position.set(8.405, 0, -24.57);
  root.addChild(mainDoor);

  // Door frame collision (Frame_02_Metal_01_0 at node 63)
  // Visual bounds: x[7.90, 8.91], z[-24.63, -24.52], y[0.12, 2.67]
  // Frame spans full doorway width x[7.90, 8.91] (width 1.01m).
  // Door visual: x[7.94, 8.87] (width 0.93m), centered at x=8.405.
  // Door swings open to the LEFT (negative x), clearing x < 7.94.
  // Frame collision should ONLY be on jambs (edges), not across doorway opening.
  // Left jamb: x[7.90, 7.94] (left edge of frame)
  // Right jamb: x[8.87, 8.91] (right edge of frame)
  // Doorway opening: x[7.94, 8.87] (door width 0.93m)
  // Left jamb collision
  addStaticBox(7.92, -24.575, 0.04, 0.11);
  // Right jamb collision
  addStaticBox(8.89, -24.575, 0.04, 0.11);
  // Note: frame jamb collisions on World layer (always solid), not toggled with door

  // Front entrance door (GLB Door_03 / Frame_01) on the store south/front wall.
  // GLB world bounds (from actual processed model):
  // - Door leaf (Door_03_Metal_02_0): x[5.716, 6.658] z[-14.330, -14.168] (0.942 x 0.162)
  // - Frame (Frame_01_Metal_02_0):    x[5.677, 6.706] z[-14.381, -14.229] (1.029 x 0.152)
  // DoorNode visual is a simple box; keep it aligned to the GLB door leaf bounds.
  const sideDoor = new DoorNode("SideDoor", {
    description: "Open the front entrance door",
    halfWidth: 0.471, // 0.942m leaf width
    halfDepth: 0.081, // 0.162m leaf depth
    color: 0x8b4513,
    startsOpen: true,
  });
  sideDoor.position.set(6.187, 0, -14.249);
  root.addChild(sideDoor);

  // Front entrance frame jamb collisions only (keep opening passable).
  // Left jamb covers frame edge x[5.677, 5.716].
  addStaticBox(5.697, -14.305, 0.039, 0.152);
  // Right jamb covers frame edge x[6.658, 6.706].
  addStaticBox(6.682, -14.305, 0.048, 0.152);
  // Note: frame jamb collisions on World layer (always solid), not toggled with door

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
  const pump1Handle = addStaticBox(-1.18, 1.21, 1.2, 1.2);
  pump1.registerCollisionHandle(pump1Handle.colliderHandle ?? -1);

  const driver1 = MeshNode.capsule(DRIVER_CAPSULE_RADIUS, DRIVER_CAPSULE_HEIGHT, 4, 12, 0x444444, {
    castShadow: true,
    receiveShadow: true,
  });
  driver1.position.set(-1.18, DRIVER_CAPSULE_HEIGHT / 2, 2.7);
  driver1.name = "Driver1";
  root.addChild(driver1);
  addStaticBox(-1.18, 2.7, DRIVER_CAPSULE_RADIUS * 2, DRIVER_CAPSULE_RADIUS * 2);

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
  const pump2Handle = addStaticBox(-1.18, 6.64, 1.2, 1.2);
  pump2.registerCollisionHandle(pump2Handle.colliderHandle ?? -1);

  const driver2 = MeshNode.capsule(DRIVER_CAPSULE_RADIUS, DRIVER_CAPSULE_HEIGHT, 4, 12, 0x444444, {
    castShadow: true,
    receiveShadow: true,
  });
  driver2.position.set(-1.18, DRIVER_CAPSULE_HEIGHT / 2, 8.1);
  driver2.name = "Driver2";
  root.addChild(driver2);
  addStaticBox(-1.18, 8.1, DRIVER_CAPSULE_RADIUS * 2, DRIVER_CAPSULE_RADIUS * 2);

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
  const pump3Handle = addStaticBox(12.84, 1.21, 1.2, 1.2);
  pump3.registerCollisionHandle(pump3Handle.colliderHandle ?? -1);

  const driver3 = MeshNode.capsule(DRIVER_CAPSULE_RADIUS, DRIVER_CAPSULE_HEIGHT, 4, 12, 0x444444, {
    castShadow: true,
    receiveShadow: true,
  });
  driver3.position.set(12.84, DRIVER_CAPSULE_HEIGHT / 2, 2.7);
  driver3.name = "Driver3";
  root.addChild(driver3);
  addStaticBox(12.84, 2.7, DRIVER_CAPSULE_RADIUS * 2, DRIVER_CAPSULE_RADIUS * 2);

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
  const pump4Handle = addStaticBox(12.84, 6.64, 1.2, 1.2);
  pump4.registerCollisionHandle(pump4Handle.colliderHandle ?? -1);

  const driver4 = MeshNode.capsule(DRIVER_CAPSULE_RADIUS, DRIVER_CAPSULE_HEIGHT, 4, 12, 0x444444, {
    castShadow: true,
    receiveShadow: true,
  });
  driver4.position.set(12.84, DRIVER_CAPSULE_HEIGHT / 2, 8.1);
  driver4.name = "Driver4";
  root.addChild(driver4);
  addStaticBox(12.84, 8.1, DRIVER_CAPSULE_RADIUS * 2, DRIVER_CAPSULE_RADIUS * 2);

  // ============================================================
  // SHELVES (inside store, matching asset shelf positions)
  // Each shelf node positioned at actual shelf unit centers
  // ============================================================

  // Row 1 (left side, x≈1.54): 6 shelf units
  const shelfPositionsLeft = [
    { x: 1.54, z: -14.68, id: 1 },
    { x: 1.54, z: -17.85, id: 2 },
    { x: 1.54, z: -17.44, id: 3 },
    { x: 1.54, z: -21.06, id: 4 },
    { x: 1.54, z: -20.66, id: 5 },
    { x: 1.54, z: -24.29, id: 6 },
  ];

  shelfPositionsLeft.forEach((pos) => {
    const shelf = new ShelfNode(`ShelfL${pos.id}`, {
      description: "Store shelf",
      taskId: `night1-arrange-shelf-l${pos.id}`,
      targetId: `shelf-l${pos.id}`,
      objectiveManager,
      itemCount: 3,
      color: 0x8a6d4b,
    });
    shelf.position.set(pos.x, 0, pos.z);
    root.addChild(shelf);
    // Collision handle for interaction (small box at shelf front)
    const handle = addStaticBox(pos.x, pos.z, 2.4, 0.63);
    shelf.registerCollisionHandle(handle.colliderHandle ?? -1);
  });

  // Row 1 additional (x≈1.65): 5 more units
  const shelfPositionsLeftExtra = [
    { x: 1.65, z: -17.85, id: 7 },
    { x: 1.65, z: -17.44, id: 8 },
    { x: 1.65, z: -21.06, id: 9 },
    { x: 1.65, z: -20.66, id: 10 },
    { x: 1.65, z: -24.29, id: 11 },
  ];

  shelfPositionsLeftExtra.forEach((pos) => {
    const shelf = new ShelfNode(`ShelfL${pos.id}`, {
      description: "Store shelf",
      taskId: `night1-arrange-shelf-l${pos.id}`,
      targetId: `shelf-l${pos.id}`,
      objectiveManager,
      itemCount: 3,
      color: 0x8a6d4b,
    });
    shelf.position.set(pos.x, 0, pos.z);
    root.addChild(shelf);
    const handle = addStaticBox(pos.x, pos.z, 2.4, 0.63);
    shelf.registerCollisionHandle(handle.colliderHandle ?? -1);
  });

  // Row 2 (right side, x≈4.05): 6 shelf units
  const shelfPositionsRight = [
    { x: 4.05, z: -14.68, id: 1 },
    { x: 4.05, z: -17.85, id: 2 },
    { x: 4.05, z: -17.44, id: 3 },
    { x: 4.05, z: -21.06, id: 4 },
    { x: 4.05, z: -20.66, id: 5 },
    { x: 4.05, z: -24.29, id: 6 },
  ];

  shelfPositionsRight.forEach((pos) => {
    const shelf = new ShelfNode(`ShelfR${pos.id}`, {
      description: "Store shelf",
      taskId: `night1-arrange-shelf-r${pos.id}`,
      targetId: `shelf-r${pos.id}`,
      objectiveManager,
      itemCount: 3,
      color: 0x8a6d4b,
    });
    shelf.position.set(pos.x, 0, pos.z);
    root.addChild(shelf);
    const handle = addStaticBox(pos.x, pos.z, 2.4, 0.63);
    shelf.registerCollisionHandle(handle.colliderHandle ?? -1);
  });

  // Counter shelf (near desk at z≈-25) - match visual desk bounds
  // Visual desk (Desk_Metal_0): x[6.42, 7.81], z[-25.53, -24.77]
  // Collision spans x[6.42, 7.81], z[-25.53, -24.77]
  const counterShelf = new ShelfNode("CounterShelf", {
    description: "Counter display",
    taskId: "night1-arrange-counter",
    targetId: "counter-1",
    objectiveManager,
    itemCount: 2,
    color: 0x8a6d4b,
  });
  // Visual desk center: (7.11, 0.77, -25.15), spans x[6.42, 7.81] (width 1.39), z[-25.53, -24.77] (depth 0.76)
  counterShelf.position.set(7.11, 0, -25.15);
  root.addChild(counterShelf);
  const counterHandle = addStaticBox(7.11, -25.15, 1.39, 0.76);
  counterShelf.registerCollisionHandle(counterHandle.colliderHandle ?? -1);



  // Monster Showcase - spawn monster with automatic animation sequence
  const monsterShowcase = new MonsterShowcase("MonsterShowcase");
  root.addChild(monsterShowcase);
}