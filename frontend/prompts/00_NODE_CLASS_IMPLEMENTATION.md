# Task: Implement a Node-tree game architecture for Three.js in an existing Vite + TypeScript project

## Context

This is an existing Vite project (a web development course project: a game website with login, a play menu, and a 3D game rendered with Three.js). I want a modular, reusable, **Godot/Roblox-style node tree** for the 3D game. Everything in the game world is a `Node` in a hierarchy. Nodes have lifecycle hooks, can have children, and clean up after themselves.

Do NOT build login, menu, or backend. Only the game engine layer plus a minimal integration point and a demo level.

## Step 0: Inspect before writing code

1. Read `package.json`, `tsconfig*.json`, `vite.config.*`, and the `src/` tree.
2. Determine whether the project uses React (and React Router) or vanilla TS, and whether a `GamePage` or equivalent already exists.
3. Check whether `three` and `@types/three` are installed (recent `three` versions ship their own types; only install `@types/three` if needed). Install `three` only if missing. Do not add any other dependency.
4. Respect existing conventions: path aliases, ESLint/Prettier rules, import style, strictness settings. If `strict` is off, still write strict-compatible code.
5. Put all new engine code under `src/game/` (adjust only if the project already has a clear convention).

## Architecture overview

- `Node`: non-spatial base class (name, parent, children, lifecycle, signals, groups).
- `Node3D extends Node`: owns a `THREE.Object3D`, exposes transform, mirrors the node hierarchy into Three's scene graph. Do NOT re-implement transform math; Three.js handles inherited transforms.
- `SceneTree`: the root. Owns the `THREE.Scene`, `WebGLRenderer`, render loop, active camera, input service, and a root `Node`.
- Concrete nodes: `MeshNode`, `LightNode`, `CameraNode`, `Skybox` (extends `Node`, non-spatial), `Character`.
- Behavior can be done by subclassing and overriding `onUpdate`, or by adding behavior nodes as children that act on `this.parent` (composition). Include one small example of the latter (`Spin` or `FollowTarget`).

## File layout

```
src/game/
  core/
    Node.ts
    Node3D.ts
    SceneTree.ts
    Signal.ts
    Input.ts
    index.ts          // re-exports
  nodes/
    MeshNode.ts
    LightNode.ts
    CameraNode.ts
    Skybox.ts
    Character.ts
    Spin.ts           // behavior-node example (rotates parent Node3D)
    index.ts
  levels/
    TestLevel.ts      // demo level
  index.ts
```

## Detailed requirements

### `Signal.ts`

- Small typed event emitter: `Signal<Args extends unknown[]>` with `connect(fn): () => void` (returns disconnect), `disconnect(fn)`, `emit(...args)`, `clear()`.
- Emitting must be safe if listeners connect/disconnect during emission (iterate over a copy).

### `Node.ts`

Properties:

- `name: string` (default: constructor name), `parent: Node | null`, `readonly children: readonly Node[]`, `tree: SceneTree | null`.
- Signals: `entered`, `ready`, `exited`, `destroyed` (typed `Signal<[]>` or `Signal<[Node]>`; your choice, be consistent).
- Groups: `addToGroup(g)`, `removeFromGroup(g)`, `isInGroup(g)`. The `SceneTree` keeps the registry; groups register when the node is in the tree and unregister on exit. Provide `tree.getGroup(name): Node[]`.

Hierarchy methods:

- `addChild(child): this`. If the child has a parent, detach it first (reparenting). If this node is already in a tree, the child enters the tree immediately. Throw a clear error if adding a node to itself or to one of its own descendants.
- `removeChild(child)`. Exits the tree but does not destroy.
- `getChild<T>(name)`, `getChildren<T extends Node>(ctor?)`, `find<T extends Node>(ctor)` (depth-first first match), `findAll`, `getParent<T>()`, and `getNode(path)` supporting `"A/B/C"` relative paths (simple, no wildcards).
- Child names must be unique among siblings: if a duplicate is added, auto-rename (`Name2`, `Name3`) rather than throwing.

Lifecycle hooks (all `protected`, default no-op, override in subclasses):

- `onEnter()`: node was added to the tree. Parent's `onEnter` runs before children's.
- `onReady()`: called once per tree entry after all children have entered AND been readied (children ready before parents, like Godot).
- `onUpdate(dt: number)`: every frame; parent before children.
- `onFixedUpdate(dt: number)`: fixed timestep (see SceneTree).
- `onExit()`: leaving the tree; children exit first, then the parent.
- `onDispose()`: free GPU/DOM/listener resources. Called exactly once from `destroy()`.

Engine-internal methods (underscore-prefixed, documented as internal): `_enterTree(tree)`, `_update(dt)`, `_fixedUpdate(dt)`, `_exitTree()`.

Destruction:

- `destroy()`: detaches from the parent, destroys all children (children first), calls `onDispose()`, emits `destroyed`, and marks the node as destroyed (`isDestroyed`). Calling it twice must be a no-op.
- `queueFree()`: defers `destroy()` until the end of the current frame's update pass (SceneTree flushes the queue). All gameplay code should use `queueFree()`; `destroy()` is for teardown.
- Mutating `children` during `_update` must not skip or double-update nodes: iterate over a snapshot and skip nodes that are no longer in the tree or are destroyed.

### `Node3D.ts`

- Constructor: `(name?: string, object3d: THREE.Object3D = new THREE.Group())`.
- `readonly object3d`. Getters `position`, `rotation`, `quaternion`, `scale` returning the underlying Three objects. Helpers: `lookAt(target: THREE.Vector3)`, `getWorldPosition(out?)`.
- On enter: add `object3d` to the nearest **ancestor `Node3D`'s** `object3d` (walk up past non-spatial nodes); if none, add to `tree.scene`. On exit: `object3d.removeFromParent()`.
- Set `object3d.name = this.name` and keep a back-reference `object3d.userData.node = this`.
- Reparenting an already-entered `Node3D` must keep Three's graph consistent.

### `SceneTree.ts`

Constructor takes `(container: HTMLElement, options?)`.

- Creates `THREE.Scene`, `THREE.WebGLRenderer({ antialias: true })`, appends the canvas to `container`, sizes to the container, `setPixelRatio(Math.min(devicePixelRatio, 2))`.
- Handles resize using `ResizeObserver` on the container (not `window.resize`). Emits a `resized: Signal<[width, height]>`.
- `readonly root: Node` (name `"root"`, with `root.tree = this`; entering is handled so that children added to `root` become active).
- `activeCamera: CameraNode | null` (setter should be what `CameraNode.makeCurrent()` uses).
- `readonly input: Input`.
- Loop: `start()` / `stop()` using `requestAnimationFrame`. Clamp `dt` to a maximum (e.g. 0.1s) to survive tab switches. Each frame: fixed-update accumulator (default 1/60 step, max 5 substeps) → `root._update(dt)` → flush `queueFree` queue → `input.endFrame()` → render with the active camera (skip render and `console.warn` once if there is none).
- Group registry (see `Node`).
- `dispose()`: stop the loop, destroy all root children, dispose the renderer, disconnect the ResizeObserver, `input.dispose()`, remove the canvas. Must be **idempotent** and safe under React StrictMode's double-mount.
- Pause support: `paused` flag that skips `onUpdate`/`onFixedUpdate` but still renders.

### `Input.ts`

- Constructed with the target element (the renderer canvas). Tracks keyboard via `window` listeners keyed by `KeyboardEvent.code`.
- API: `isDown(code)`, `wasPressed(code)`, `wasReleased(code)` (true for exactly one frame), `mouseDelta` (accumulated per frame), `isMouseDown(button)`, `getAxis(negCode, posCode): number`, `getVector(left, right, up, down): THREE.Vector2` (normalised).
- `endFrame()` clears the per-frame state. `dispose()` removes every listener it added.
- Clear all held keys on window `blur`.
- Pointer lock: expose `requestPointerLock()` / `exitPointerLock()` but do not enable it automatically.

### `MeshNode.ts`

- Constructor accepts `(name, geometry, material)` and wraps a `THREE.Mesh`. Options: `castShadow`, `receiveShadow`.
- Static helpers: `MeshNode.box(size, color)`, `MeshNode.plane(w, h, color)`, `MeshNode.sphere(r, color)`.
- Ownership rule: geometry/material created by the helpers are **owned** and disposed in `onDispose()`. Geometry/material passed in by the caller are **not** disposed unless `{ ownsResources: true }` is set. Document this in a comment.
- Support loading a glTF later: leave a clearly marked `// TODO: asset loader` note, but do not implement a loader now.

### `LightNode.ts`

- Wraps `AmbientLight`, `DirectionalLight`, `PointLight`, or `SpotLight` through a discriminated-union options object, e.g. `new LightNode("Sun", { kind: "directional", color, intensity, castShadow })`.
- Directional and spot lights' `target` must be correctly parented so that moving the node works. Expose sensible shadow map defaults (size 2048, reasonable camera bounds) and a way to override them.
- Dispose shadow maps in `onDispose()`.

### `CameraNode.ts`

- Wraps `PerspectiveCamera` (fov, near, far options). `readonly camera`.
- `makeCurrent()` sets `tree.activeCamera`; if no active camera exists when it enters the tree, it becomes current automatically. If the current camera exits or is destroyed, `tree.activeCamera` becomes `null`.
- Updates `camera.aspect` and the projection matrix on the tree's `resized` signal (connect in `onEnter`, disconnect in `onExit`).

### `Skybox.ts` (extends `Node`, NOT `Node3D`)

- Options: solid `color`, or a vertical gradient (top/bottom colors, implemented with a small `CanvasTexture` or shader-free approach), or a `THREE.CubeTexture`.
- On enter: set `tree.scene.background` (and optionally `scene.environment`); on exit: restore the previous value. Dispose any texture it created.

### `Character.ts` (extends `Node3D`)

- Simple controllable character: WASD / arrow movement on the XZ plane, `speed` option, rotates to face the movement direction, uses `input` from `this.tree`.
- Builds its own child `MeshNode` (capsule if `THREE.CapsuleGeometry` exists in the installed three version, otherwise cylinder + sphere) in `onReady`.
- No physics. Include a short comment noting where a physics step would plug into `onFixedUpdate`.
- Emits a `moved` signal is NOT required; keep it minimal.

### `Spin.ts` (behavior-node example)

- `class Spin extends Node` with `axis` and `speed`; in `onUpdate`, rotates `this.parent` if it is a `Node3D`. Warn once if the parent is not.

### `levels/TestLevel.ts`

Export `buildTestLevel(tree: SceneTree): void` that adds to `tree.root`:

- `Skybox` (gradient), ambient + directional `LightNode` (with shadows), a large ground `MeshNode` plane, a `MeshNode` box with a `Spin` child, a `Character`, and a `CameraNode` positioned behind and above the character, looking at it (a simple follow behavior node, e.g. `FollowTarget`, that lerps toward `target.position + offset`, is a good second composition example. Add it to `nodes/`).

## Integration

- If a `GamePage` (React) exists, update it; otherwise create one if the project uses React, or a `mountGame(container: HTMLElement): () => void` function if it is vanilla TS. In React:

```tsx
useEffect(() => {
  const tree = new SceneTree(mountRef.current!);
  buildTestLevel(tree);
  tree.start();
  return () => tree.dispose();
}, []);
```

- Container must fill its area (e.g. `100vw × 100vh`); the canvas must not cause scrollbars.
- Do not modify unrelated login/menu code. If no routing exists yet, mount the game on the main page for now and mention that in your summary.

## Code quality rules

- TypeScript strict-compatible; avoid `any` (use `unknown` and narrowing when necessary).
- ES modules, named exports, barrel `index.ts` files.
- Short doc comments on every public class and method explaining *why*, not just what.
- No global mutable singletons; everything hangs off the `SceneTree` instance.
- Every listener, `requestAnimationFrame` handle, observer, and GPU resource created must have a matching teardown.
- No new dependencies besides `three` (and its types if required).
- Keep the files small and focused; if `Node.ts` goes beyond ~300 lines, reconsider.

## Verification (do all of these, and report results)

1. `npx tsc --noEmit` passes with zero errors; also run the project's lint script and build (`npm run build`) if they exist.
2. `npm run dev`: the demo level renders: skybox, lit ground, a spinning cube, the controllable character, and the follow camera. WASD moves the character.
3. Resize the window: the canvas and aspect ratio update with no stretching.
4. Leak check: mount and unmount the game 5 times (navigate away and back, or toggle it). After unmount, `renderer.info.memory.geometries` and `.textures` must return to zero, and no `requestAnimationFrame` loop or listeners may remain active. Also verify the game works under React StrictMode.
5. Tree-logic sanity checks (write them as Vitest tests only if Vitest is already set up; otherwise a temporary script that you delete afterwards): lifecycle order (onEnter parent→child, onReady child→parent), reparenting, `queueFree` during update, duplicate-name handling, cycle prevention.

## Deliverables

- All files above, implemented and compiling.
- A final summary listing: files created/modified, any deviations from this spec and why, assumptions about the project setup, and 3–5 suggested next steps (e.g. asset loader, physics, behavior nodes, level serialization).
- Do not leave debug logs, commented-out code, or placeholder `TODO`s except the single asset-loader note specified above.

## Non-goals (do not implement)

Authentication, menus, backend calls, physics engine, asset/glTF loading, networking, ECS, serialization, audio, UI overlays.
