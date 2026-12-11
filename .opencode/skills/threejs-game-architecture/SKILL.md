---
name: threejs-game-architecture
description: "Preserve and extend NIGHT SHIFT's vanilla Three.js engine: node lifecycle, scene-tree ownership, fixed-step simulation, input, groups, signals, disposal, resize, and level composition. Use when adding or changing nodes, levels, engine services, or the game loop; not for visual styling, React screens, gameplay tuning, or release QA."
---

# Three.js Game Architecture

## When to use

Load this skill when a task involves:

- adding or changing a `Node`/`Node3D` subclass, a level, or an engine service;
- the game loop, fixed timestep, pause/resume, or update order;
- input plumbing, node groups, `Signal` connections, or scene-tree queries;
- renderer/canvas lifecycle, resize, ownership, disposal, or remounting;
- deciding whether logic belongs in the engine, React UI, or content/level code.

Do not use it for the PS1 art pass (`retro-ps1-graphics`), React screen work
(`react-threejs-integration`), gameplay pacing (`web-gameplay-systems`), or the
verification pass (`browser-game-testing`).

## Non-negotiable project rules

1. The renderer is **vanilla Three.js**. Never migrate to React Three Fiber,
   Babylon.js, Phaser, or another engine.
2. `GameSession` is the only boundary React may use to start, pause, resume, or
   dispose the engine. React must not reach into `SceneTree` internals.
3. `SceneTree` is the single runtime owner. There is exactly one renderer, one
   root node, one `requestAnimationFrame` loop, and one active camera.
4. Game rules must not live in Three.js objects. `Object3D` is presentation;
   authoritative state belongs in nodes/systems with explicit APIs.
5. All engine-owned resources must have an owner and a disposal path.

## Current project map

| File | Responsibility |
| --- | --- |
| `frontend/src/game/core/SceneTree.ts` | Renderer, scene, root node, fixed-step loop, resize, groups, deferred-destruction queue, disposal |
| `frontend/src/game/core/Node.ts` | Tree structure, lifecycle hooks, groups, deferred destruction |
| `frontend/src/game/core/Node3D.ts` | Mirrors node hierarchy into the Three.js scene graph |
| `frontend/src/game/core/Input.ts` | Keyboard/pointer polling owned by the tree |
| `frontend/src/game/core/Signal.ts` | Typed, dependency-free event emitter |
| `frontend/src/game/GameSession.ts` | Small engine API exposed to React |
| `frontend/src/game/levels/TestLevel.ts` | Greybox level composition and camera bootstrap |
| `frontend/src/game/nodes/` | Reusable node types (`Character`, `CameraNode`, lights, meshes, skybox, behaviors) |
| `frontend/src/app/components/GameCanvas.tsx` | The only React component that creates/disposes a session |

## Architecture rules

### 1. Ownership

- `SceneTree` owns `THREE.WebGLRenderer`, `THREE.Scene`, `root`, `input`,
  resize observation, the loop, and teardown.
- `Node` owns its subtree. `addChild`/`removeChild`/`destroy` are the only
  supported ways to change membership.
- `Node3D` owns its `Object3D` attachment. Do not add game objects directly to
  `tree.scene`; compose through nodes.
- `GameSession` owns the public lifecycle contract and is idempotent.
- React owns menus, HUD, overlays, localization, and persistence.

### 2. Update order

- `onFixedUpdate(dt)` runs at a fixed `1/60` step for gameplay, timers,
  collision, and deterministic state.
- `onUpdate(dt)` runs once per rendered frame for interpolation, camera follow,
  and visuals.
- Parent hooks run before children. `onReady` runs children before parent.
- `queueFree()` defers destruction to the end of the frame; use `destroy()` only
  when teardown cannot wait.
- Never add a second `requestAnimationFrame` loop or call `renderer.render`
  outside `SceneTree`.

### 3. Pause and lifecycle

- `pause()` freezes simulation updates but keeps rendering the last frame.
- `resume()` must not create a second loop or reset the scene.
- `dispose()` must stop the loop, destroy nodes, disconnect signals, remove the
  canvas, and be safe to call twice.
- Treat React StrictMode double-mount as a normal case: create in the effect,
  dispose in cleanup, and never retain the session across renders.

### 4. Groups and signals

- Use groups for cross-system queries (`enemies`, `interactables`, `lights`).
  Group membership is automatically removed on exit/destruction.
- Use `Signal` for typed events. Store the returned `Connection` and disconnect
  it in `onExit`/`onDispose`.
- Do not use global event buses or module-level mutable game state.

### 5. Resource ownership

- `MeshNode` only disposes geometry/material when `ownsResources` is true.
- Shared geometry/material/textures are borrowed; do not dispose them from a
  consumer node.
- Clone loader results before mutating per-instance materials or skeletons.
- Dispose anything the node created: geometries, materials, textures, render
  targets, shadow maps.

### 6. Resize and camera

- `SceneTree` observes its container and fires `resized`; `CameraNode` listens
  and updates its aspect/projection.
- Do not set canvas CSS size and drawing-buffer size independently by hand.
- Exactly one camera should be current. `makeCurrent()` is explicit; changing
  cameras must not leave a disposed camera active.

## Workflow

1. **Inspect first.** Read the owning files and the nearest existing node/level.
   Confirm the current lifecycle and ownership before proposing changes.
2. **Write the behavior contract.** One or two sentences: what updates, at which
   step, who owns it, what it emits, and how it is destroyed.
3. **Choose the extension point.** New reusable behavior -> `nodes/`; one-off
   level assembly -> `levels/`; shared engine service -> `core/`; React-facing
   operation -> `GameSession`.
4. **Implement the smallest slice.** Prefer composition (child behavior nodes)
   over inheritance. Keep hot paths allocation-light; reuse vectors.
5. **Compose and wire.** Add nodes to a level, register groups, connect signals,
   and make the camera current.
6. **Validate.** Run the project checks and a lifecycle smoke test.
7. **Report.** List changed files, ownership decisions, tests run, and risks.

## Practical examples

### A. A fixed-step gameplay node

```ts
import { Node } from "../core/Node";
import { Signal } from "../core/Signal";

export class NightTimer extends Node {
  private remaining: number;
  readonly expired = new Signal<[]>();

  constructor(name: string, seconds: number) {
    super(name);
    this.remaining = seconds;
  }

  protected override onFixedUpdate(dt: number): void {
    if (this.remaining <= 0) return;
    this.remaining = Math.max(0, this.remaining - dt);
    if (this.remaining === 0) this.expired.fire();
  }
}
```

Use `onFixedUpdate` for rules, never for rendering.

### B. Group query instead of a global registry

```ts
const interactables = tree.getGroup("interactables")
  .filter((node): node is Interactable => node instanceof Interactable);

// On the node:
protected override onReady(): void {
  this.addToGroup("interactables");
}
```

### C. Signal cleanup on exit

```ts
import type { Connection } from "../core/Signal";

private connection: Connection<[number, number]> | null = null;

protected override onEnter(): void {
  if (!this.tree) return;
  this.connection = this.tree.resized.connect((w, h) => this.layout(w, h));
}

protected override onExit(): void {
  this.connection?.disconnect();
  this.connection = null;
}
```

### D. Compose a level without touching the renderer

```ts
import * as THREE from "three";
import { Character } from "../nodes/Character";
import { CameraNode } from "../nodes/CameraNode";
import { FollowTarget } from "../nodes/FollowTarget";
import type { SceneTree } from "../core/SceneTree";

export function buildNightLevel(tree: SceneTree): void {
  const root = tree.root;

  const camera = new CameraNode("NightCamera", { fov: 68, near: 0.1, far: 80 });
  camera.position.set(0, 2.2, 6);
  root.addChild(camera);

  const player = new Character("Player", { speed: 3.2 });
  root.addChild(player);
  camera.addChild(new FollowTarget("Follow", player, { offset: new THREE.Vector3(0, 2.2, 4.5), sharpness: 6 }));

  camera.makeCurrent();
}
```

## Validation requirements

Run from `frontend/`:

```bash
bun run typecheck
bun run typecheck:test
bun run test
bun run build
```

Then verify, in a browser or the available automation:

- exactly one `<canvas>` exists after mount and after remount;
- WebGL context is live and `SceneTree.paused` behaves correctly;
- dispose stops the loop and removes the canvas;
- no duplicate RAF loop after pause/resume;
- resize keeps aspect and canvas buffer consistent;
- no console/page errors.

## Failure modes to avoid

- Adding `Object3D`s directly to `scene` and losing node lifecycle.
- Creating geometry/materials inside `onUpdate` every frame.
- Disposing shared resources from one consumer.
- Storing engine objects in React state.
- Using `queueFree()` for teardown while paused and expecting immediate removal.
- Starting a second loop in a component, system, or debug helper.
- Rewriting working engine files to match a generic tutorial.

## Source attribution

Condensed and adapted from these MIT-licensed repositories:

- `agioracle/web-game-development-skills` — `references/three-webgl-architecture.md`,
  `references/foundations.md`, `references/threejs-vanilla-starter.md`.
  Copyright (c) 2026 Agi.
- `breakerh/threejs-react-skill` — `references/architecture.md`.
  Copyright (c) 2026 breakerh.
- `majidmanzarpour/threejs-game-skills` — `threejs-gameplay-systems/SKILL.md`.
  Copyright (c) 2026 Majid Manzarpour.

The project-specific rules, file map, and examples were written for NIGHT
SHIFT. Full MIT text and notices: `NOTICE.md` in this directory.
