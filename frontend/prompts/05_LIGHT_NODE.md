# Implement Roblox-style Light Nodes

## Objective

Implement a Roblox-inspired lighting class hierarchy in the existing game engine.

The implementation must be divided into two stages:

1. Implement the abstract base `Light` class in `src/game/core/Light.ts`.
2. Implement the three concrete light classes in `src/game/nodes/`:
   - `PointLight`
   - `SpotLight`
   - `SurfaceLight`

The goal is to reproduce Roblox's public API and behavior as closely as reasonably possible while using Three.js as the underlying rendering engine.

Use the existing engine architecture and coding conventions. Do not introduce unnecessary abstractions or redesign existing systems.

---

## 1. Mandatory preliminary inspection

Before writing any code, inspect the following existing implementations:

- `src/game/core/Node.ts`
- `src/game/core/Node3D.ts`
- `src/game/nodes/BasePartine properties.

Its `size` property is a `Three.Vector3`.

Important: A light can be parented to a `BasePart`, and the implementation should account for this when determining its position and orientation.

---

## 2. Class hierarchy and file structure

Implement the following hierarchy:

```text
Node
└── Node3D<Three.Light>
    └── Light (abstract)
        ├── PointLight
        ├── SpotLight
        └── SurfaceLight
```

Recommended file structure:

```text
src/game/
├── core/
│   ├── Light.ts
│   └── NormalId.ts
│
└── nodes/
    ├── PointLight.ts
    ├── SpotLight.ts
    └── SurfaceLight.ts
```

`NormalId.ts` should only be created if an equivalent enum does not already exist.

### Naming conventions

Follow the existing TypeScript conventions:

- Classes: PascalCase.
- Properties: camelCase.
- Methods: camelCase.
- Enum: PascalCase.

Examples:

```typescript
class PointLight
class SpotLight
class SurfaceLight

light.brightness
light.color
light.enabled
light.shadows
light.range
light.angle
light.face

NormalId.Front
NormalId.Back
```

Do not use Roblox's original PascalCase property names.

---

## 3. Base Light class

**File:** `src/game/core/Light.ts`

Create an abstract generic class:

```typescript
export abstract class Light<TLight extends Three.Light = Three.Light>
    extends Node3D<TLight>
```

The class must be abstract. It must not be directly instantiated.

Its subclasses will provide the actual Three.js light object through the constructor.

### Properties

Implement the following public properties:

| Property | Type | Three.js mapping |
|---|---|---|
| `brightness` | `number` | `Light.intensity` |
| `color` | `Three.Color` | `Light.color` |
| `enabled` | `boolean` | `Object3D.visible` |
| `shadows` | `boolean` | `Light.castShadow` |

Requirements:

- Use getters and setters.
- Changes must immediately affect the underlying Three.js light.
- Avoid maintaining duplicate state when the Three.js object already provides the corresponding property.
- The `color` property must use Three.js's native `Three.Color`. Do not implement a custom Color3 system.
- Preserve a consistent Three.Color reference where practical, using `.copy()` when assigning a new color rather than unnecessarily replacing the underlying color object.
- `enabled = false` must disable the light's visibility without destroying it.
- `shadows` must control the light's `castShadow` property.

Do not implement inherited Node or Node3D properties again.

---

## 4. NormalId enum

**File:** `src/game/core/NormalId.ts`

If the project does not already have an equivalent enum, implement:

```typescript
export enum NormalId {
    Right,
    Top,
    Back,
    Left,
    Bottom,
    Front
}
```

The enum represents the six faces of a Roblox-style part.

Use the following local-space normal directions:

| NormalId | Local direction |
|---|---|
| Right | (+1, 0, 0) |
| Left | (-1, 0, 0) |
| Top | (0, +1, 0) |
| Bottom | (0, -1, 0) |
| Front | (0, 0, -1) |
| Back | (0, 0, +1) |

Keep the coordinate convention consistent with Three.js and the existing engine.

The enum should be reusable by both `SpotLight` and `SurfaceLight`.

---

## 5. PointLight

**File:** `src/game/nodes/PointLight.ts`

Implement:

```typescript
export class PointLight extends Light<Three.PointLight>
```

Create an underlying `Three.PointLight` in its constructor.

### Properties

| Property | Type | Three.js mapping |
|---|---|---|
| `range` | `number` | `PointLight.distance` |

Requirements:

- Implement a getter and setter.
- Changing `range` must immediately update the underlying light's distance.
- Preserve the other shared properties inherited from `Light`.
- Do not implement additional properties or functions that are not part of the requested Roblox API.

---

## 6. SpotLight

**File:** `src/game/nodes/SpotLight.ts`

Implement:

```typescript
export class SpotLight extends Light<Three.SpotLight>
```

Create an underlying `Three.SpotLight` in its constructor.

### Properties

| Property | Type | Three.js mapping |
|---|---|---|
| `angle` | `number` | `SpotLight.angle` |
| `face` | `NormalId` | Light orientation |
| `range` | `number` | `SpotLight.distance` |

Requirements:

### Angle

Roblox expresses the angle in degrees, while Three.js uses radians.

Additionally, Three.js's `SpotLight.angle` represents the half-angle of the spotlight cone.

Implement the appropriate conversion so that the public `angle` property follows Roblox's full cone-angle convention.

Do not expose radians through the public API.

### Face

The `face` property determines the direction in which the light emits relative to its parent part.

Requirements:

- Use the `NormalId` enum.
- Changing `face` must immediately update the light's orientation.
- Support all six directions.
- The light must follow its parent part's rotation.
- Do not hardcode world-space directions.

### Direction implementation

Three.js `SpotLight` uses a separate `target` object to determine its emission direction.

Account for this when implementing orientation.

The target must be correctly integrated into the Three.js scene graph so that it follows the light and its parent transforms.

Do not assume rotating the spotlight object alone changes its emission direction.

---

## 7. SurfaceLight

**File:** `src/game/nodes/SurfaceLight.ts`

Implement:

```typescript
export class SurfaceLight extends Light<Three.SpotLight>
```

Use `Three.SpotLight` as the underlying implementation where appropriate.

Three.js does not provide a direct equivalent of Roblox's `SurfaceLight`, so this class must approximate its behavior.

### Properties

| Property | Type | Three.js mapping |
|---|---|---|
| `angle` | `number` | `SpotLight.angle` |
| `face` | `NormalId` | Light orientation |
| `range` | `number` | `SpotLight.distance` |

Requirements:

- Follow the same public property conventions as `SpotLight`.
- `angle` must use degrees in the public API.
- `range` must map to Three.js distance.
- `face` must support all six `NormalId` directions.
- The light must emit outward from the selected face of its parent `BasePart`.

### Surface positioning

Unlike a regular spotlight, a surface light should originate from the selected surface of its parent part.

When its parent is a `BasePart`:

- Determine the selected face's local normal.
- Use the part's `size` to determine the corresponding surface position.
- Position the light at the selected face rather than the center of the part.
- Ensure the light follows subsequent parent transformations.
- Changing `face` must update both its position and emission direction.

Do not assume that every possible parent is a `BasePart`. Handle unsupported parent types safely without breaking the existing Node3D parenting implementation.

### Three.js limitations

Three.js does not provide a perfect Roblox SurfaceLight equivalent.

Using a spotlight approximation is acceptable, provided that:
- Its direction is correct.
- Its position is correct.
- Its range and angle work.
- Its limitations are documented.

Do not introduce a complicated custom lighting system just to reproduce Roblox's renderer.

---

## 8. Constructors and defaults

Follow the existing constructor convention used by `BasePart`:

```typescript
constructor(name: string) {
    super(name, new Three.SomeLight(...))
}
```

Each concrete light must instantiate its own appropriate Three.js light.

Use Roblox's documented defaults for the public properties wherever they can be established from the official API.

Do not arbitrarily invent defaults.

The base class should own shared properties, while concrete classes should own their specific properties.

---

## 9. Lifecycle and parenting

This section is especially important.

The engine already manages parenting through `Node` and `Node3D`.

Do not:
- Manually add light objects to `World.scene`.
- Implement a second parenting system.
- Override `destroy()` unnecessarily.
- Duplicate `Node3D`'s scene attachment logic.
- Create additional scene trees.

If a subclass needs to override `onParentChanged()`, preserve the existing behavior by calling `super.onParentChanged(oldParent, newParent)`.

Any internal Three.js helper objects, such as spotlight targets, must be managed carefully and must not interfere with the engine's Node hierarchy.

Ensure that destroying a light does not leave orphaned Three.js objects or targets.

---

## 10. Scope restrictions

Only implement the requested lighting classes and the required enum.

Do not:
- Modify `Node.ts`, `Node3D.ts`, `BasePart.ts`, or `World.ts` unless an actual blocker is discovered.
- Introduce a custom Color3 implementation.
- Modify the renderer or global shadow-map configuration.
- Implement inherited Instance properties.
- Implement additional lighting classes.
- Add unrelated utilities or abstractions.
- Introduce unnecessary dependencies.
- Overengineer the implementation.

If an existing project convention conflicts with this prompt, inspect the surrounding code and prefer the existing engine convention where appropriate.

If an architectural issue prevents a correct implementation, explain it before making unrelated changes.

---

## 11. Validation

After implementation:

1. Run the existing TypeScript type checker.
2. Resolve all errors introduced by the implementation.
3. Verify that all three concrete classes can be instantiated.
4. Verify that the abstract `Light` cannot be instantiated directly.
5. Verify that changing each public property updates its underlying Three.js object.
6. Verify all six `NormalId` directions.
7. Verify that parent transformations propagate correctly to spotlight and surface-light directions.
8. Verify that `SurfaceLight` positioning updates when its face changes.
9. Verify that destroying a light does not leave its underlying objects or targets attached to the scene.

Do not modify unrelated files to silence existing errors.

---

## 12. Final report

When finished, provide:

- Files created.
- Files modified.
- Brief explanation of each class.
- Roblox-to-Three.js property mappings.
- Any approximations or unsupported behaviors.
- TypeScript validation results.
- Any remaining limitations.

The implementation should be straightforward, maintainable, and consistent with the existing engine architecture.